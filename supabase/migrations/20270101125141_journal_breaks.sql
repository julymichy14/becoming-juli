-- Phase 7: choose the apps of every session, rest days and vacations, a journal, and a copy of your data.

-- 1. Every session is for the apps you choose, not only in Creator Mode.
--    Sessions from before this change named no apps, so the table still accepts an empty list;
--    start_session, below, does not.
alter table public.wallet_sessions drop constraint wallet_sessions_check;
alter table public.wallet_sessions add constraint wallet_sessions_kind_rules
  check (case when kind = 'creator' then purpose <> '' and cardinality(apps) > 0 else purpose = '' end);
comment on table public.wallet_sessions is 'Time set aside for the chosen apps, or for creating with them.';

-- The running session that opens this app, if there is one. What you chose opens whatever its rule.
-- An empty list is a session that was already going when this change arrived: it opens every app.
create or replace function private.gate_session(p_user uuid, p_app text)
returns setof public.wallet_sessions
language sql
stable
set search_path = ''
as $$
  select * from public.wallet_sessions s
    where s.user_id = p_user and s.ends_at > now() and (p_app = any (s.apps) or s.apps = '{}')
$$;

-- As before, but you say which apps it is for.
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

-- 2. Breaks. A rest day asks for no habits. On vacation every app opens as well.
--    Breaks that have passed stay here, so looking back never counts those days as missed.
create table public.breaks (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('rest', 'vacation')),
  starts_on date not null,
  ends_on date not null,
  check (ends_on >= starts_on and ends_on - starts_on < 366 and (kind = 'vacation' or ends_on = starts_on))
);
create index breaks_user on public.breaks (user_id, ends_on);
comment on table public.breaks is 'Rest days and vacations. Changed only through functions.';
revoke all on public.breaks from anon, authenticated;
grant select (id, kind, starts_on, ends_on) on public.breaks to authenticated;
alter table public.breaks enable row level security;
create policy "Read your own breaks" on public.breaks
  for select to authenticated using ((select auth.uid()) = user_id);

-- 'rest', 'vacation', or nothing.
create function private.break_on(p_user uuid, p_day date)
returns text
language sql
stable
set search_path = ''
as $$ select kind from public.breaks where user_id = p_user and p_day between starts_on and ends_on limit 1 $$;

-- As in Phase 5, but on a break no habit is required. They stay on the page, and still earn minutes.
create or replace function private.fill_days(p_user uuid)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_from date;
  v_before integer;
  v_late boolean;
begin
  -- "for update" makes a second device wait its turn, so two changes never mix.
  select (now() at time zone timezone)::date, days_filled_through + 1
    into v_today, v_from
    from public.profiles where user_id = p_user for update;
  if v_today is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  v_from := coalesce(v_from, v_today);

  v_before := private.balance(p_user);
  v_late := exists (
    select 1 from public.focus_timers where user_id = p_user and ends_at <= now() and day < v_today
  );

  -- A timer that has reached its end finishes its habit, even if the app was closed.
  -- It counts for the day it was started, also when it ran past midnight.
  with ended as (
    delete from public.focus_timers where user_id = p_user and ends_at <= now() returning habit_id, day, ends_at
  )
  update public.habit_days d set completed_at = ended.ends_at
    from ended where d.habit_id = ended.habit_id and d.day = ended.day and d.completed_at is null;

  -- A new day has begun, or a timer from an earlier day has only now paid.
  if v_from < v_today then
    perform private.apply_cap(p_user, v_today);
  elsif v_late then
    perform private.apply_cap(p_user, v_today, private.balance(p_user) - v_before);
  end if;

  -- A timer goes when its habit is put away, or is no longer finished with a timer.
  delete from public.focus_timers t using public.habits h
    where t.user_id = p_user and h.id = t.habit_id and (h.status <> 'active' or h.verification <> 'timer');

  -- Traveling west can make "today" an earlier date again. Forget unfinished rows for
  -- the days ahead; they are made again, from the plan at that time, when the day comes.
  -- A row that holds written words is never deleted, here or below.
  delete from public.habit_days d
    where d.user_id = p_user and d.day > v_today and d.completed_at is null and d.reflection is null
      and not exists (select 1 from public.focus_timers t where t.habit_id = d.habit_id and t.day = d.day);

  -- Days that have passed
  insert into public.habit_days
    (habit_id, day, user_id, name, plant, duration_minutes, verification, required, reward_minutes)
  select h.id, v_from + i, h.user_id, h.name, h.plant, h.duration_minutes, h.verification,
      h.required and private.break_on(h.user_id, v_from + i) is null, h.reward_minutes
    from public.habits h cross join generate_series(0, v_today - v_from - 1) as i
    where h.user_id = p_user and h.status = 'active' and extract(isodow from v_from + i) = any (h.weekdays)
  on conflict do nothing;

  -- Today follows the plan until a habit is done; from then on it is history.
  -- If today was already written down as past (see above), only add what is missing.
  insert into public.habit_days as d
    (habit_id, day, user_id, name, plant, duration_minutes, verification, required, reward_minutes)
  select h.id, v_today, h.user_id, h.name, h.plant, h.duration_minutes, h.verification,
      h.required and private.break_on(h.user_id, v_today) is null, h.reward_minutes
    from public.habits h
    where h.user_id = p_user and h.status = 'active' and extract(isodow from v_today) = any (h.weekdays)
  on conflict (habit_id, day) do update
    set name = excluded.name, plant = excluded.plant, duration_minutes = excluded.duration_minutes,
        verification = excluded.verification, required = excluded.required, reward_minutes = excluded.reward_minutes
    where d.completed_at is null and v_from <= v_today
      and (d.name, d.plant, d.duration_minutes, d.verification, d.required, d.reward_minutes)
        is distinct from (excluded.name, excluded.plant, excluded.duration_minutes, excluded.verification,
          excluded.required, excluded.reward_minutes);

  delete from public.habit_days d using public.habits h
    where d.habit_id = h.id and d.user_id = p_user and d.day = v_today and v_from <= v_today
      and d.completed_at is null and d.reflection is null
      and not (h.status = 'active' and extract(isodow from v_today) = any (h.weekdays));

  -- Never move backwards, for the same reason.
  update public.profiles set days_filled_through = v_today - 1
    where user_id = p_user and (days_filled_through is null or days_filled_through < v_today - 1);

  return v_today;
end;
$$;

-- Brings today's unfinished habits in line with a break that was just planned or ended.
create function private.apply_break(p_user uuid, p_today date)
returns void
language sql
set search_path = ''
as $$
  update public.habit_days d set required = h.required and private.break_on(p_user, p_today) is null
    from public.habits h
    where h.id = d.habit_id and d.user_id = p_user and d.day = p_today and d.completed_at is null
$$;

-- Plans a break. The app chooses the id, so tapping again after a lost reply changes nothing.
create function public.take_break(p_id uuid, p_kind text, p_starts_on date, p_ends_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := private.fill_days(auth.uid()); -- write down the past with the old plan first
begin
  if exists (
    select 1 from public.breaks where id = p_id and user_id = auth.uid()
      and (kind, starts_on, ends_on) = (p_kind, p_starts_on, p_ends_on)
  ) then
    return;
  end if;
  if p_starts_on < v_today then raise exception 'break_past'; end if; -- history does not change
  if p_ends_on < p_starts_on then raise exception 'break_dates'; end if;
  if exists (
    select 1 from public.breaks where user_id = auth.uid() and starts_on <= p_ends_on and ends_on >= p_starts_on
  ) then
    raise exception 'break_overlap';
  end if;
  insert into public.breaks (id, user_id, kind, starts_on, ends_on)
    values (p_id, auth.uid(), p_kind, p_starts_on, p_ends_on);
  perform private.apply_break(auth.uid(), v_today);
end;
$$;

-- From today on, the break is over. Days of it that have passed stay a break.
create function public.end_break(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := private.fill_days(auth.uid());
begin
  delete from public.breaks where id = p_id and user_id = auth.uid() and starts_on >= v_today;
  update public.breaks set ends_on = v_today - 1 where id = p_id and user_id = auth.uid() and ends_on >= v_today;
  perform private.apply_break(auth.uid(), v_today);
end;
$$;

-- As in Phase 6, plus breaks, and a session that is for other apps.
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

-- 3. The journal. It never earns or costs anything.
create table public.journal_entries (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  prompt text not null default '' check (char_length(prompt) <= 200),
  body text not null check (char_length(body) between 1 and 20000),
  version uuid not null, -- a new one with every save
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index journal_entries_user on public.journal_entries (user_id, created_at desc);
comment on table public.journal_entries is 'Private writing. Never log it or copy it into tests.';
revoke all on public.journal_entries from anon, authenticated;
grant select (id, day, prompt, body, version, created_at, updated_at) on public.journal_entries to authenticated;
alter table public.journal_entries enable row level security;
create policy "Read your own entries" on public.journal_entries
  for select to authenticated using ((select auth.uid()) = user_id);

-- Every save brings its own new version id, and the ids this device already knows: the one it
-- opened, and any it sent. So a lost reply never looks like a change from another device, and a
-- real change from another device is never overwritten. p_is_new: nothing was confirmed saved yet.
create function public.save_entry(p_id uuid, p_body text, p_prompt text, p_version uuid, p_known uuid[], p_is_new boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := private.fill_days(auth.uid()); -- also makes a second device wait its turn
  v_body text := private.tidy(p_body);
  v_old public.journal_entries;
begin
  select * into v_old from public.journal_entries where id = p_id and user_id = auth.uid();
  if not found then
    if p_is_new is not true then raise exception 'entry_gone'; end if;
    insert into public.journal_entries (id, user_id, day, prompt, body, version)
      values (p_id, auth.uid(), v_today, p_prompt, v_body, p_version);
    return;
  end if;
  if v_old.body <> v_body and (v_old.version = any (p_known)) is not true then raise exception 'entry_changed'; end if;
  update public.journal_entries set body = v_body, version = p_version, updated_at = clock_timestamp() where id = p_id;
end;
$$;

create function public.delete_entry(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$ delete from public.journal_entries where id = p_id and user_id = auth.uid() $$;

-- 4. Everything you saved, in one answer. "security invoker" means it sees exactly what you may
--    read yourself: only your rows, and no tokens or device addresses.
create function public.export_my_data()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'settings', (select to_jsonb(t) from (select timezone, daily_limit_minutes, rollover_cap_minutes, default_gate_mode
      from public.profiles) t),
    'habits', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]') from (select id, name, plant, category,
      description, duration_minutes, weekdays, verification, required, reward_minutes, status, created_at from public.habits) t),
    'habit_days', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day, t.name), '[]') from (select habit_id, day, name, plant,
      duration_minutes, verification, required, reward_minutes, completed_at, reflection from public.habit_days) t),
    'wallet_entries', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from (select id, day, kind, minutes, label
      from public.wallet_entries) t),
    'wallet_sessions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.started_at), '[]') from (select id, kind, purpose,
      apps, day, planned_minutes, used_minutes, started_at, ends_at from public.wallet_sessions) t),
    'breaks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.starts_on), '[]') from (select id, kind, starts_on, ends_on
      from public.breaks) t),
    'journal', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]') from (select id, day, prompt, body,
      created_at, updated_at from public.journal_entries) t),
    'app_rules', (select coalesce(jsonb_agg(to_jsonb(t) order by t.app), '[]') from (select a.app, a.mode,
      array(select h.habit_id from public.gate_app_habits h where h.app = a.app) as habit_ids from public.gate_apps a) t)
  )
$$;

revoke execute on function public.take_break(uuid, text, date, date), public.end_break(uuid),
  public.save_entry(uuid, text, text, uuid, uuid[], boolean), public.delete_entry(uuid), public.export_my_data()
  from public, anon, authenticated;
grant execute on function public.take_break(uuid, text, date, date), public.end_break(uuid),
  public.save_entry(uuid, text, text, uuid, uuid[], boolean), public.delete_entry(uuid), public.export_my_data()
  to authenticated;
