-- My Year in Color: every evening the day gets a color and a few words.
-- From 21:00 until that is done, the wallet shows nothing and every app waits. The owner's own rule.

create table public.color_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  mood text not null check (mood in ('joyful', 'loved', 'calm', 'tired', 'sad', 'stressed')),
  note text not null check (char_length(note) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
comment on table public.color_days is 'One color and a few private words for each day.';
revoke all on public.color_days from anon, authenticated;
grant select (day, mood, note) on public.color_days to authenticated;
alter table public.color_days enable row level security;
create policy "Read your own colors" on public.color_days
  for select to authenticated using ((select auth.uid()) = user_id);

-- Empty: this person does not use it, and nothing ever locks.
alter table public.profiles add column color_from date;

-- The newest day that may get its color: today from 21:00 on the person's own clock, and before that yesterday.
create function private.color_latest(p_user uuid)
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone timezone - interval '21 hours')::date from public.profiles where user_id = p_user
$$;

-- The day everything waits for, or null. Only the newest one: an older gap stays a gap and locks nothing.
create function private.color_due(p_user uuid)
returns date
language sql
stable
set search_path = ''
as $$
  select d.day from (select private.color_latest(p_user) as day) d join public.profiles p on p.user_id = p_user
    where p.color_from <= d.day
      and not exists (select 1 from public.color_days c where c.user_id = p_user and c.day = d.day)
$$;

-- For the app: when it began, which day is the newest, and the day that is missing.
create function public.color_today()
returns table (started date, latest date, due date)
language sql
stable
security definer
set search_path = ''
as $$
  select color_from, private.color_latest(user_id), private.color_due(user_id)
    from public.profiles where user_id = auth.uid()
$$;

-- Begins today. Asking twice changes nothing.
create function public.start_color()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := private.fill_days(auth.uid());
begin
  update public.profiles set color_from = v_today where user_id = auth.uid() and color_from is null;
end;
$$;

-- Ends it and keeps every color. Not while a day is missing, or it would be the way around the rule.
create function public.stop_color()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.fill_days(auth.uid());
  if private.color_due(auth.uid()) is not null then raise exception 'color_first'; end if;
  update public.profiles set color_from = null where user_id = auth.uid();
end;
$$;

-- Colors a day, or changes it. Never a day that has not reached its evening.
create function public.save_color(p_day date, p_mood text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.fill_days(auth.uid());
  if p_day > private.color_latest(auth.uid()) then raise exception 'color_early'; end if;
  if not exists (select 1 from public.profiles where user_id = auth.uid() and color_from <= p_day)
    and not exists (select 1 from public.color_days where user_id = auth.uid() and day = p_day) then
    raise exception 'color_range';
  end if;
  insert into public.color_days (user_id, day, mood, note) values (auth.uid(), p_day, p_mood, private.tidy(p_note))
    on conflict (user_id, day) do update set mood = excluded.mood, note = excluded.note;
end;
$$;

-- As before, and while a color is missing the balance is zero and "held" says what comes back.
-- No line is written in wallet_entries, so nothing can get lost: the minutes are only hidden.
drop function public.wallet_today();
create function public.wallet_today()
returns table (balance integer, spent_today integer, daily_limit integer, rollover_cap integer, required_left integer, held integer)
language sql
stable
security definer
set search_path = ''
as $$
  select case when t.due is null then t.total else 0 end,
    (select coalesce(-sum(e.minutes), 0)::integer from public.wallet_entries e
      where e.user_id = t.user_id and e.kind in ('spent', 'refunded') and e.day = t.today),
    t.daily_limit_minutes,
    t.rollover_cap_minutes,
    (select count(*)::integer from public.habit_days d
      where d.user_id = t.user_id and d.day = t.today and d.required and d.completed_at is null),
    case when t.due is null then null else t.total end -- null: nothing is held
  from (select p.*, (now() at time zone p.timezone)::date as today, private.color_due(p.user_id) as due,
      private.balance(p.user_id) as total from public.profiles p where p.user_id = auth.uid()) t
$$;

-- As before, and the missing color comes first.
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

-- As before, and the missing color comes first here too.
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
  if private.color_due(v_user) is not null then raise exception 'color_first'; end if;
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

-- As before, with one more question: 'evening', asked by an automation just after 21:00. While the color is
-- missing, WhatsApp gets no "Open anyway" and one that was already given does not count.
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
begin
  update public.gate_devices set last_used_at = now()
    where token_hash = private.fingerprint(p_token) returning user_id into v_user;
  if v_user is null then return jsonb_build_object('answer', 'allow', 'problem', 'unknown token'); end if;
  v_today := private.fill_days(v_user);

  if v_app = 'session' then
    -- A reminder can be left over from a session you ended early, or go off during the next one. Then nothing
    -- happens. Each session opens the pause page once, so a leftover cannot open it a second time.
    update public.wallet_sessions set pause_opened_at = now()
      where reminded_at is not null and pause_opened_at is null
        and id in (select id from private.just_ended(v_user, interval '15 minutes'));
    if found then
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '?session=over');
    end if;
    return jsonb_build_object('answer', 'allow');
  end if;
  if v_app = 'evening' then
    if private.color_due(v_user) is null then return jsonb_build_object('answer', 'allow'); end if;
    return jsonb_build_object('answer', 'redirect', 'page', v_page || '?needs=color');
  end if;
  if v_app = 'reminded' then
    update public.wallet_sessions set reminded_at = now()
      where user_id = v_user and ends_at > now() and reminded_at is null;
    return jsonb_build_object('answer', 'allow');
  end if;
  if v_app is null or v_app not in ('instagram', 'tiktok', 'pinterest', 'youtube', 'whatsapp') then
    return jsonb_build_object('answer', 'allow', 'problem', 'unknown app');
  end if;

  v_missing := private.gate_missing(v_user, v_app, v_today);
  if v_missing is null or v_missing <> 'color' and exists (
    select 1 from public.gate_passes where user_id = v_user and app = v_app and open_until > now()
  ) then
    -- An app opened by a session also gets the time for a reminder, until the shortcut confirms
    -- that it added one. Without that confirmation the silent message still comes.
    -- Rounded up to a whole minute, because reminders have no seconds and must not come early.
    select ends_at into v_ends_at from private.gate_session(v_user, v_app) where reminded_at is null;
    return jsonb_strip_nulls(jsonb_build_object('answer', 'allow', 'remind_at',
      to_char(date_trunc('minute', v_ends_at + interval '59.999 seconds') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
  end if;

  v_page := v_page || '?app=' || v_app || '&needs=' || v_missing;
  -- The owner's choice: messages stay reachable, everything else stays firm.
  if v_app = 'whatsapp' and v_missing <> 'color' then
    delete from public.gate_passes
      where user_id = v_user and created_at < now() - interval '10 minutes' and coalesce(open_until, now()) <= now();
    v_code := private.random_code();
    insert into public.gate_passes (code_hash, user_id, app) values (private.fingerprint(v_code), v_user, v_app);
    v_page := v_page || '&pass=' || v_code;
  end if;
  return jsonb_build_object('answer', 'redirect', 'page', v_page);
end;
$$;

-- The same copy of your data as before, with the colors.
create or replace function public.export_my_data()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'settings', (select to_jsonb(t) from (select timezone, daily_limit_minutes, rollover_cap_minutes, default_gate_mode,
      display_name, show_verse from public.profiles) t),
    'habits', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]') from (select id, name, plant, category,
      description, duration_minutes, weekdays, verification, required, reward_minutes, status, created_at from public.habits) t),
    'habit_days', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day, t.name), '[]') from (select habit_id, day, name, plant,
      duration_minutes, verification, required, reward_minutes, completed_at, reflection from public.habit_days) t),
    'wallet_entries', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from (select id, day, kind, minutes, label
      from public.wallet_entries) t),
    'wallet_sessions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.started_at), '[]') from (select id, kind, purpose,
      apps, day, planned_minutes, used_minutes, started_at, ends_at from public.wallet_sessions) t),
    'german_checks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day), '[]') from (select entry_id, day, correct,
      mistakes, minutes from public.german_checks) t),
    'color_days', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day), '[]') from (select day, mood, note
      from public.color_days) t),
    'breaks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.starts_on), '[]') from (select id, kind, starts_on, ends_on
      from public.breaks) t),
    'journal', case when public.journal_is_open() then (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]')
      from (select id, day, prompt, body, created_at, updated_at from public.journal_entries) t) end,
    'weeks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.week), '[]') from (select w.week, w.days, w.minutes_earned,
      w.minutes_spent, array(select to_jsonb(h) from (select k.name, k.plant, k.category, k.planned, k.done, k.minutes
        from public.week_habits k where k.week = w.week order by k.name) h) as habits from public.weeks w) t),
    'app_rules', (select coalesce(jsonb_agg(to_jsonb(t) order by t.app), '[]') from (select a.app, a.mode,
      array(select h.habit_id from public.gate_app_habits h where h.app = a.app) as habit_ids from public.gate_apps a) t)
  )
$$;

-- The minutes set aside on each day, from the Monday seven weeks ago until today. For the chart in the wallet.
create function public.used_by_day()
returns table (day date, minutes integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select d.day::date, coalesce(-sum(e.minutes), 0)::integer
  from (select (now() at time zone timezone)::date as today from public.profiles) t
    cross join generate_series(date_trunc('week', t.today::timestamp) - interval '49 days', t.today, interval '1 day') d(day)
    left join public.wallet_entries e on e.day = d.day::date and e.kind in ('spent', 'refunded')
  group by d.day order by d.day
$$;

revoke execute on function public.color_today(), public.start_color(), public.stop_color(), public.save_color(date, text, text),
  public.wallet_today(), public.used_by_day() from public, anon, authenticated;
grant execute on function public.color_today(), public.start_color(), public.stop_color(), public.save_color(date, text, text),
  public.wallet_today(), public.used_by_day() to authenticated;
