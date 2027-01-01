-- Phase 17: church time. You turn it on, and every connected app waits until 18:00 of that day.
-- WhatsApp can be opened for 5 minutes in an emergency, and then not again for 10 minutes.

create table public.church_locks (
  user_id uuid primary key references auth.users (id) on delete cascade, -- one each: a new one replaces the old
  started_at timestamptz not null default now(),
  ends_at timestamptz not null check (ends_at > started_at)
);
comment on table public.church_locks is 'The last church time of each person. It is over when ends_at has passed.';
revoke all on public.church_locks from anon, authenticated;
grant select on public.church_locks to authenticated;
alter table public.church_locks enable row level security;
create policy "Read your own church time" on public.church_locks
  for select to authenticated using ((select auth.uid()) = user_id);

-- The same two moments a session has, for the 5 minutes of WhatsApp.
alter table public.gate_passes
  add column reminded_at timestamptz,
  add column pause_opened_at timestamptz;

-- The church time that is going now, if there is one.
create function private.church(p_user uuid)
returns setof public.church_locks
language sql
stable
set search_path = ''
as $$ select * from public.church_locks where user_id = p_user and ends_at > now() $$;

-- During church time, when this app can be opened for 5 minutes again, like "11:45". Empty: right now.
create function private.church_again(p_user uuid, p_app text)
returns text
language sql
stable
set search_path = ''
as $$
  -- Rounded up, so the page never promises a minute too early
  select to_char(date_trunc('minute', least(max(g.open_until) + interval '10 minutes', max(c.ends_at))
      + interval '59.999 seconds') at time zone max(p.timezone), 'HH24:MI')
    from private.church(p_user) c join public.profiles p on p.user_id = c.user_id
      join public.gate_passes g on g.user_id = c.user_id and g.app = p_app
    where g.open_until > now() - interval '10 minutes'
$$;

-- For the screen: until when it goes on, until when it can be undone, and if 18:00 has passed today.
create function public.church_now()
returns table (until timestamptz, undo_until timestamptz, late boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.ends_at, c.started_at + interval '5 minutes', (now() at time zone p.timezone)::time >= '18:00'
    from public.profiles p left join private.church(p.user_id) c on true where p.user_id = auth.uid()
$$;

create function public.start_church()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_today date := private.fill_days(v_user); -- also makes a second device wait its turn
  v_ends_at timestamptz;
begin
  if exists (select 1 from private.church(v_user)) then return; end if; -- a double tap changes nothing
  select (v_today + time '18:00') at time zone timezone into v_ends_at from public.profiles where user_id = v_user;
  if v_ends_at <= now() then raise exception 'church_late'; end if;
  -- A running session ends, and its whole minutes go back to the wallet.
  perform public.end_session(id) from public.wallet_sessions where user_id = v_user and ends_at > now();
  -- An emergency is possible from the first minute, whatever was opened before.
  delete from public.gate_passes where user_id = v_user;
  insert into public.church_locks as c (user_id, started_at, ends_at) values (v_user, now(), v_ends_at)
    on conflict (user_id) do update set started_at = excluded.started_at, ends_at = excluded.ends_at;
end;
$$;

-- Only for a tap by mistake. After 5 minutes it stays until 18:00.
create function public.undo_church()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.church_locks where user_id = auth.uid() and started_at > now() - interval '5 minutes';
  if exists (select 1 from private.church(auth.uid())) then raise exception 'church_firm'; end if;
end;
$$;

-- As before, and church time comes after the color and a habit that holds the app.
create or replace function private.gate_missing(p_user uuid, p_app text, p_today date)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_mode text := private.gate_mode(p_user, p_app);
  v_break text := private.break_on(p_user, p_today);
begin
  -- Before everything else: a vacation, a session or an app that is always free does not open it either.
  if private.color_due(p_user) is not null then return 'color'; end if;
  -- Then a habit that holds this app. Only a session from before midnight goes on: its minutes are already spent.
  if exists (select 1 from private.holds(p_user) h where p_app = any (h.hold_apps))
    and not exists (select 1 from private.gate_session(p_user, p_app) s where s.day < p_today) then
    return 'hold';
  end if;
  -- Church time also holds the apps that are always free, and goes on during a vacation.
  if exists (select 1 from private.church(p_user)) then return 'church'; end if;
  if v_break = 'vacation' then return null; end if;
  -- A session could only start once the habits were done, and its minutes are spent. So it is
  -- enough by itself, also when it runs past midnight and a new day's habits are waiting.
  if exists (select 1 from private.gate_session(p_user, p_app)) then return null; end if;
  if v_mode = 'specific_habits' then
    if v_break = 'rest' then return null; end if; -- no habit is asked of you today
    -- Only chosen habits that are planned today count. With none of them, the app opens.
    return (select 'habit' where exists (
      select 1 from public.gate_app_habits g
        join public.habits h on h.id = g.habit_id and h.status = 'active'
        join public.habit_days d on d.habit_id = g.habit_id and d.day = p_today
        where g.user_id = p_user and g.app = p_app and d.completed_at is null));
  end if;
  if v_mode in ('strict', 'habit_first') and exists (
    select 1 from public.habit_days where user_id = p_user and day = p_today and required and completed_at is null
  ) then
    return 'habits';
  end if;
  if v_mode in ('strict', 'earn_your_time') then
    -- 'choice': a session is going, but for other apps.
    return case when exists (select 1 from public.wallet_sessions where user_id = p_user and ends_at > now())
      then 'choice' else 'session' end;
  end if;
  return null;
end;
$$;

-- As before, with church time.
create or replace function public.gate_status(p_token text, p_app text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_page text := 'https://julymichy14.github.io/becoming-juli/#/gate';
  v_app text := lower(private.tidy(p_app));
  v_user uuid;
  v_today date;
  v_missing text;
  v_ends_at timestamptz;
  v_code text;
  v_church public.church_locks;
begin
  update public.gate_devices set last_used_at = now()
    where token_hash = private.fingerprint(p_token) returning user_id into v_user;
  if v_user is null then return jsonb_build_object('answer', 'allow', 'problem', 'unknown token'); end if;
  v_today := private.fill_days(v_user);
  select * into v_church from private.church(v_user);

  if v_app = 'session' then
    -- A reminder can be left over from a session you ended early, or go off during the next one. Then nothing
    -- happens. Each session opens the pause page once, so a leftover cannot open it a second time.
    update public.wallet_sessions set pause_opened_at = now()
      where reminded_at is not null and pause_opened_at is null
        and id in (select id from private.just_ended(v_user, interval '15 minutes'));
    if found then
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '?session=over');
    end if;
    -- The same for the 5 minutes of WhatsApp during church time.
    update public.gate_passes set pause_opened_at = now()
      where user_id = v_user and reminded_at is not null and pause_opened_at is null and v_church.user_id is not null
        and open_until between now() - interval '15 minutes' and now();
    if found then
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '?app=whatsapp&needs=church'
        || coalesce('&again=' || private.church_again(v_user, 'whatsapp'), ''));
    end if;
    return jsonb_build_object('answer', 'allow');
  end if;
  if v_app = 'evening' then
    if private.color_due(v_user) is not null then
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '?needs=color');
    end if;
    if exists (select 1 from private.holds(v_user) h where h.hold_apps <> '{}') then
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '?needs=hold');
    end if;
    return jsonb_build_object('answer', 'allow');
  end if;
  if v_app = 'reminded' then
    update public.wallet_sessions set reminded_at = now()
      where user_id = v_user and ends_at > now() and reminded_at is null;
    update public.gate_passes set reminded_at = now()
      where user_id = v_user and open_until > now() and reminded_at is null and v_church.user_id is not null;
    return jsonb_build_object('answer', 'allow');
  end if;
  if v_app is null or v_app not in ('instagram', 'tiktok', 'pinterest', 'youtube', 'whatsapp') then
    return jsonb_build_object('answer', 'allow', 'problem', 'unknown app');
  end if;

  v_missing := private.gate_missing(v_user, v_app, v_today);
  if v_missing is null or v_missing not in ('color', 'hold') and exists (
    select 1 from public.gate_passes where user_id = v_user and app = v_app and open_until > now()
  ) then
    -- An app opened by a session also gets the time for a reminder, until the shortcut confirms
    -- that it added one. Without that confirmation the silent message still comes.
    -- Rounded up to a whole minute, because reminders have no seconds and must not come early.
    select ends_at into v_ends_at from private.gate_session(v_user, v_app) where reminded_at is null;
    if v_church.user_id is not null then -- no session runs now, so it is the 5 minutes that end
      select max(open_until) into v_ends_at from public.gate_passes
        where user_id = v_user and app = v_app and open_until > now() and reminded_at is null;
    end if;
    return jsonb_strip_nulls(jsonb_build_object('answer', 'allow', 'remind_at',
      to_char(date_trunc('minute', v_ends_at + interval '59.999 seconds') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
  end if;

  v_page := v_page || '?app=' || v_app || '&needs=' || v_missing;
  -- The owner's choice: messages stay reachable, everything else stays firm.
  if v_app = 'whatsapp' and v_missing not in ('color', 'hold') then
    delete from public.gate_passes
      where user_id = v_user and coalesce(open_until, created_at) < now() - interval '10 minutes';
    if private.church_again(v_user, v_app) is not null then
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '&again=' || private.church_again(v_user, v_app));
    end if;
    v_code := private.random_code();
    insert into public.gate_passes (code_hash, user_id, app) values (private.fingerprint(v_code), v_user, v_app);
    v_page := v_page || '&pass=' || v_code;
  end if;
  return jsonb_build_object('answer', 'redirect', 'page', v_page);
end;
$$;

-- As before. During church time a page from earlier cannot skip the 10 minutes either.
create or replace function public.open_anyway(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.gate_passes p set open_until = now() + interval '5 minutes'
    where p.code_hash = private.fingerprint(p_code) and p.open_until is null and p.created_at > now() - interval '10 minutes'
      and private.church_again(p.user_id, p.app) is null;
  return found;
end;
$$;

-- As before, and not during church time.
create or replace function public.start_session(
  p_id uuid, p_kind text, p_minutes integer, p_purpose text default '', p_apps text[] default '{}'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_today date := private.fill_days(v_user); -- also makes a second device wait its turn
  v_now timestamptz := clock_timestamp(); -- after the wait; now() is from before it
  v_ends_at timestamptz;
  v_spent integer;
  v_limit integer;
begin
  select ends_at into v_ends_at from public.wallet_sessions where id = p_id and user_id = v_user;
  if v_ends_at > v_now then return; end if; -- a double tap changes nothing
  if v_ends_at is not null then raise exception 'session_over'; end if;
  if exists (select 1 from public.wallet_sessions where user_id = v_user and ends_at > v_now) then
    raise exception 'other_session';
  end if;
  if exists (select 1 from private.church(v_user)) then raise exception 'church_time'; end if;
  if private.color_due(v_user) is not null then raise exception 'color_first'; end if;
  if exists (select 1 from private.holds(v_user) h where h.hold_minutes or h.hold_apps && p_apps) then raise exception 'hold_first'; end if;
  if exists (
    select 1 from public.habit_days where user_id = v_user and day = v_today and required and completed_at is null
  ) then
    raise exception 'habits_first';
  end if;
  if coalesce(cardinality(p_apps), 0) = 0 then raise exception 'app_needed'; end if;
  if p_minutes > private.balance(v_user) then raise exception 'not_enough_minutes'; end if;

  select coalesce(-sum(minutes), 0) into v_spent from public.wallet_entries
    where user_id = v_user and day = v_today and kind in ('spent', 'refunded');
  select daily_limit_minutes into v_limit from public.profiles where user_id = v_user;
  if v_spent + p_minutes > v_limit then raise exception 'over_limit'; end if;

  insert into public.wallet_sessions (id, user_id, kind, purpose, apps, day, planned_minutes, used_minutes, ends_at)
    values (p_id, v_user, p_kind, private.tidy(p_purpose), p_apps, v_today, p_minutes, p_minutes,
      v_now + make_interval(mins => p_minutes));
  insert into public.wallet_entries (user_id, day, kind, minutes, label)
    values (v_user, v_today, 'spent', -p_minutes, private.tidy(p_purpose));
end;
$$;

revoke execute on function private.church(uuid), private.church_again(uuid, text), public.church_now(), public.start_church(),
  public.undo_church() from public, anon, authenticated;
grant execute on function public.church_now(), public.start_church(), public.undo_church() to authenticated;
