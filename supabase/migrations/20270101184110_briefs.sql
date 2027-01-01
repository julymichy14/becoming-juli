-- Phase 13: habits that hold, the priorities of a day, and one sheet of notes for each day.

-- 1. A habit can hold things back until it is done. Empty hold_from: it holds nothing.
alter table public.habits
  add column hold_from time, -- from this time of day, on the person's own clock
  add column hold_apps text[] not null default '{}'
    check (hold_apps <@ '{instagram,tiktok,pinterest,youtube,whatsapp}'::text[]),
  add column hold_habits uuid[] not null default '{}', -- these cannot be done yet. An id of a deleted habit does nothing
  add column hold_minutes boolean not null default false, -- the wallet shows 0 meanwhile
  add column hold_on_breaks boolean not null default false; -- also on rest days and vacations
grant select (hold_from, hold_apps, hold_habits, hold_minutes, hold_on_breaks) on public.habits to authenticated;

-- 'plan' is finished with the priorities of the day, 'review' by looking back on them in a few words.
alter table public.habits drop constraint habits_verification_check;
alter table public.habits add constraint habits_verification_check
  check (verification in ('check', 'timer', 'reflection', 'plan', 'review'));

-- 2. The few things that matter on a day.
create table public.priorities (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  words text not null check (char_length(words) between 1 and 200),
  done_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  unique (user_id, day, words)
);
comment on table public.priorities is 'The few things that matter on a day. Changed only through functions.';

-- 3. One free sheet for each day.
create table public.day_notes (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  body text not null check (char_length(body) <= 20000),
  version uuid not null, -- to notice that another device changed it
  primary key (user_id, day)
);
comment on table public.day_notes is 'One sheet of free notes for each day. Changed only through functions.';

revoke all on public.priorities, public.day_notes from anon, authenticated;
grant select (id, day, words, done_at, created_at) on public.priorities to authenticated;
grant select (day, body, version) on public.day_notes to authenticated;
alter table public.priorities enable row level security;
alter table public.day_notes enable row level security;
create policy "Read your own priorities" on public.priorities
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read your own notes" on public.day_notes
  for select to authenticated using ((select auth.uid()) = user_id);

create function private.local_day(p_user uuid)
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone timezone)::date from public.profiles where user_id = p_user $$;

-- The habits that hold something back at this moment: planned today, not done, and their time has come.
create function private.holds(p_user uuid)
returns setof public.habits
language sql
stable
set search_path = ''
as $$
  select h.* from public.profiles p
    join public.habits h on h.user_id = p.user_id and h.status = 'active'
    join public.habit_days d on d.habit_id = h.id and d.day = private.local_day(p_user) and d.completed_at is null
    where p.user_id = p_user and h.hold_from <= (now() at time zone p.timezone)::time
      and (h.hold_on_breaks or private.break_on(p_user, d.day) is null)
$$;

-- For the app, so Today can say what waits for what.
create function public.holds_now()
returns table (habit_id uuid, name text, apps text[], habits uuid[], minutes boolean)
language sql
stable
security definer
set search_path = ''
as $$ select id, name, hold_apps, hold_habits, hold_minutes from private.holds(auth.uid()) order by hold_from, name $$;

-- Adds a priority for today or tomorrow. Sending it twice changes nothing.
create function public.add_priority(p_id uuid, p_day date, p_words text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := private.fill_days(auth.uid()); -- also makes a second device wait its turn
begin
  if p_day not in (v_today, v_today + 1) then raise exception 'new_day'; end if;
  if (select count(*) from public.priorities where user_id = auth.uid() and day = p_day) >= 10 then
    raise exception 'too_many_priorities';
  end if;
  insert into public.priorities (id, user_id, day, words) values (p_id, auth.uid(), p_day, private.tidy(p_words))
    on conflict do nothing;
end;
$$;

create function public.check_priority(p_id uuid, p_done boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.priorities set done_at = case when p_done then coalesce(done_at, now()) end
    where id = p_id and user_id = auth.uid()
$$;

-- Only today's and tomorrow's: what a past day was about does not change.
create function public.remove_priority(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.priorities where id = p_id and user_id = auth.uid() and day >= private.local_day(auth.uid())
$$;

-- Writes unfinished priorities down again for tomorrow. Today keeps them too, as they were.
create function public.move_priorities(p_ids uuid[], p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.fill_days(auth.uid()) is distinct from p_day then raise exception 'new_day'; end if;
  insert into public.priorities (id, user_id, day, words)
    select gen_random_uuid(), user_id, p_day + 1, words from public.priorities
      where user_id = auth.uid() and day = p_day and done_at is null and id = any (p_ids) order by created_at
    on conflict do nothing;
end;
$$;

-- Only how many: the pause page shows no words. "total" is 0 when nothing is planned.
create function public.count_priorities()
returns table (open integer, total integer)
language sql
stable
security definer
set search_path = ''
as $$
  select (count(*) filter (where done_at is null))::integer, count(*)::integer
    from public.priorities where user_id = auth.uid() and day = private.local_day(auth.uid())
$$;

-- Saves the sheet of a day. p_known has the version that was opened and every one sent since, because a reply
-- can get lost after it was saved. Any other version comes from another device, and is never overwritten.
create function public.save_note(p_day date, p_body text, p_version uuid, p_known uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_day > private.fill_days(auth.uid()) then raise exception 'new_day'; end if;
  insert into public.day_notes as n (user_id, day, body, version) values (auth.uid(), p_day, p_body, p_version)
    on conflict (user_id, day) do update set body = excluded.body, version = excluded.version
    where n.version = any (p_known);
  if not found then raise exception 'note_changed'; end if;
end;
$$;

-- 4. As before, with what a habit holds.
drop function public.save_habit(text, text, integer, smallint[], text, boolean, integer, uuid, text, text, boolean);
create function public.save_habit(
  p_name text,
  p_plant text,
  p_duration_minutes integer,
  p_weekdays smallint[],
  p_verification text,
  p_required boolean,
  p_reward_minutes integer,
  p_id uuid,
  p_category text default '',
  p_description text default '',
  p_is_new boolean default false,
  p_hold_from time default null,
  p_hold_apps text[] default '{}',
  p_hold_habits uuid[] default '{}',
  p_hold_minutes boolean default false,
  p_hold_on_breaks boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_weekdays smallint[] := array(select distinct unnest(p_weekdays) order by 1);
  -- Only habits of your own can wait for this one
  v_habits uuid[] := array(select id from public.habits where user_id = auth.uid() and id = any (p_hold_habits) order by id);
begin
  perform private.fill_days(auth.uid()); -- write down the past with the old plan first

  if p_is_new then
    insert into public.habits as h (id, user_id, name, plant, category, description, duration_minutes, weekdays,
        verification, required, reward_minutes, hold_from, hold_apps, hold_habits, hold_minutes, hold_on_breaks)
      values (p_id, auth.uid(), private.tidy(p_name), p_plant, private.tidy(p_category), private.tidy(p_description),
        p_duration_minutes, v_weekdays, p_verification, p_required, p_reward_minutes, p_hold_from, p_hold_apps, v_habits,
        p_hold_minutes, p_hold_on_breaks)
      on conflict (id) do update
        set name = excluded.name, plant = excluded.plant, category = excluded.category,
            description = excluded.description, duration_minutes = excluded.duration_minutes,
            weekdays = excluded.weekdays, verification = excluded.verification, required = excluded.required,
            reward_minutes = excluded.reward_minutes, hold_from = excluded.hold_from, hold_apps = excluded.hold_apps,
            hold_habits = excluded.hold_habits, hold_minutes = excluded.hold_minutes,
            hold_on_breaks = excluded.hold_on_breaks, updated_at = now()
        where h.user_id = auth.uid()
      returning id into v_id;
  else
    update public.habits
      set name = private.tidy(p_name), plant = p_plant, category = private.tidy(p_category),
          description = private.tidy(p_description),
          duration_minutes = p_duration_minutes, weekdays = v_weekdays, verification = p_verification,
          required = p_required, reward_minutes = p_reward_minutes, hold_from = p_hold_from, hold_apps = p_hold_apps,
          hold_habits = v_habits, hold_minutes = p_hold_minutes, hold_on_breaks = p_hold_on_breaks, updated_at = now()
      where id = p_id and user_id = auth.uid()
      returning id into v_id;
  end if;
  if v_id is null then raise exception 'not_found'; end if;
  -- If A waits for B and B waits for A, neither could ever be done.
  if exists (
    with recursive waiting as (
      select unnest(hold_habits) as id from public.habits where id = v_id
      union select unnest(h.hold_habits) from waiting w join public.habits h on h.id = w.id
    ) select 1 from waiting where id = v_id
  ) then
    raise exception 'hold_circle';
  end if;

  perform private.fill_days(auth.uid()); -- then bring today in line with the new plan
  return v_id;
end;
$$;

-- As before, but not while another habit holds this one. A plan needs a priority, and a review needs words.
create or replace function public.complete_habit(p_id uuid, p_day date, p_reflection text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reflection text := nullif(private.tidy(p_reflection), '');
  v_day public.habit_days;
begin
  if private.fill_days(auth.uid()) is distinct from p_day then raise exception 'new_day'; end if;

  select * into v_day from public.habit_days where habit_id = p_id and day = p_day and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  if v_day.completed_at is not null then return; end if; -- a double tap changes nothing
  if exists (select 1 from private.holds(auth.uid()) h where p_id = any (h.hold_habits)) then raise exception 'habit_waits'; end if;
  if v_day.verification = 'timer' then raise exception 'timer_needed'; end if;
  if v_day.verification = 'plan' and not exists (
    select 1 from public.priorities where user_id = auth.uid() and day = p_day
  ) then
    raise exception 'plan_needed';
  end if;
  if v_day.verification in ('reflection', 'review') and v_reflection is null then raise exception 'reflection_needed'; end if;

  update public.habit_days set completed_at = now(), reflection = coalesce(v_reflection, reflection)
    where habit_id = p_id and day = p_day;
end;
$$;

-- As before, but not while another habit holds this one.
create or replace function public.start_timer(p_id uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day public.habit_days;
  v_timer public.focus_timers;
begin
  if private.fill_days(auth.uid()) is distinct from p_day then raise exception 'new_day'; end if;

  select * into v_day from public.habit_days where habit_id = p_id and day = p_day and user_id = auth.uid();
  if not found or v_day.verification <> 'timer' then raise exception 'not_found'; end if;
  if v_day.completed_at is not null then return; end if;
  if exists (select 1 from private.holds(auth.uid()) h where p_id = any (h.hold_habits)) then raise exception 'habit_waits'; end if;

  select * into v_timer from public.focus_timers where user_id = auth.uid();
  if found then
    if v_timer.habit_id = p_id and v_timer.day = p_day then return; end if; -- a double tap changes nothing
    raise exception 'other_timer';
  end if;

  insert into public.focus_timers (user_id, habit_id, day, target_minutes, ends_at)
    values (auth.uid(), p_id, p_day, v_day.duration_minutes, now() + make_interval(mins => v_day.duration_minutes));
end;
$$;

-- As before, and after the color comes a habit that holds this app.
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

-- As before, and not while a habit holds the minutes or one of these apps.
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

-- As before. The question 'evening' can be asked at any time of day, and also looks for a habit that holds apps.
-- WhatsApp gets no "Open anyway" while a habit holds it, because that habit names it on purpose.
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
    return jsonb_strip_nulls(jsonb_build_object('answer', 'allow', 'remind_at',
      to_char(date_trunc('minute', v_ends_at + interval '59.999 seconds') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
  end if;

  v_page := v_page || '?app=' || v_app || '&needs=' || v_missing;
  -- The owner's choice: messages stay reachable, everything else stays firm.
  if v_app = 'whatsapp' and v_missing not in ('color', 'hold') then
    delete from public.gate_passes
      where user_id = v_user and created_at < now() - interval '10 minutes' and coalesce(open_until, now()) <= now();
    v_code := private.random_code();
    insert into public.gate_passes (code_hash, user_id, app) values (private.fingerprint(v_code), v_user, v_app);
    v_page := v_page || '&pass=' || v_code;
  end if;
  return jsonb_build_object('answer', 'redirect', 'page', v_page);
end;
$$;

-- As before, and a habit can hold the minutes too. "held_by" says which.
drop function public.wallet_today();
create function public.wallet_today()
returns table (balance integer, spent_today integer, daily_limit integer, rollover_cap integer, required_left integer, held integer,
  held_by text)
language sql
stable
security definer
set search_path = ''
as $$
  select case when t.due is null and t.hold is null then t.total else 0 end,
    (select coalesce(-sum(e.minutes), 0)::integer from public.wallet_entries e
      where e.user_id = t.user_id and e.kind in ('spent', 'refunded') and e.day = t.today),
    t.daily_limit_minutes,
    t.rollover_cap_minutes,
    (select count(*)::integer from public.habit_days d
      where d.user_id = t.user_id and d.day = t.today and d.required and d.completed_at is null),
    case when t.due is null and t.hold is null then null else t.total end, -- null: nothing is held
    case when t.due is null then t.hold end -- the habit it waits for. Empty for My Year in Color
  from (select p.*, (now() at time zone p.timezone)::date as today, private.color_due(p.user_id) as due,
      (select h.name from private.holds(p.user_id) h where h.hold_minutes order by h.hold_from, h.name limit 1) as hold,
      private.balance(p.user_id) as total from public.profiles p where p.user_id = auth.uid()) t
$$;

-- The same copy of your data as before, with the new tables.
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
      description, duration_minutes, weekdays, verification, required, reward_minutes, status, created_at, hold_from, hold_apps, hold_habits,
      hold_minutes, hold_on_breaks from public.habits) t),
    'priorities', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day, t.created_at), '[]') from (select day, words, done_at,
      created_at from public.priorities) t),
    'day_notes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day), '[]') from (select day, body from public.day_notes) t),
    'habit_days', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day, t.name), '[]') from (select habit_id, day, name, plant,
      duration_minutes, verification, required, reward_minutes, completed_at, reflection from public.habit_days) t),
    'wallet_entries', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from (select id, day, kind, minutes, label
      from public.wallet_entries) t),
    'wallet_sessions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.started_at), '[]') from (select id, kind, purpose,
      apps, day, planned_minutes, used_minutes, started_at, ends_at from public.wallet_sessions) t),
    'german_checks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day), '[]') from (select entry_id, day, correct,
      mistakes, minutes from public.german_checks) t),
    'kept_days', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day, t.name), '[]') from (select day, name, plant, category,
      done from public.kept_days) t),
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

revoke execute on function public.holds_now(), public.add_priority(uuid, date, text), public.check_priority(uuid, boolean),
  public.remove_priority(uuid), public.move_priorities(uuid[], date), public.count_priorities(),
  public.save_note(date, text, uuid, uuid[]), public.wallet_today(),
  public.save_habit(text, text, integer, smallint[], text, boolean, integer, uuid, text, text, boolean, time, text[], uuid[],
    boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.holds_now(), public.add_priority(uuid, date, text), public.check_priority(uuid, boolean),
  public.remove_priority(uuid), public.move_priorities(uuid[], date), public.count_priorities(),
  public.save_note(date, text, uuid, uuid[]), public.wallet_today(),
  public.save_habit(text, text, integer, smallint[], text, boolean, integer, uuid, text, text, boolean, time, text[], uuid[],
    boolean, boolean)
  to authenticated;
