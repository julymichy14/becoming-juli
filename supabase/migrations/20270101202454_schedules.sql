-- Phase 16: a habit can also come back every month, once a year, or every few days, weeks or months,
-- and it can have a first and a last day.

alter table public.habits
  add column repeats text not null default 'weekly' check (repeats in
    ('weekly', 'month_weekday', 'month_day', 'yearly', 'every_days', 'every_weeks', 'every_months')),
  add column repeat_week smallint check (repeat_week between 1 and 5), -- the first to fourth of the month; 5 is the last
  add column repeat_day smallint check (repeat_day between 1 and 31), -- in a shorter month, its last day
  add column repeat_month smallint check (repeat_month between 1 and 12),
  add column repeat_every smallint check (repeat_every between 1 and 365),
  add column starts_on date, -- empty: no first day. "Every 2 weeks" counts from here
  add column ends_on date,
  add constraint habits_range_check check (ends_on >= starts_on),
  -- "is not null" everywhere, because a check that is empty counts as passed
  add constraint habits_repeats_complete check (case repeats
    when 'weekly' then true
    when 'month_weekday' then repeat_week is not null
    when 'month_day' then repeat_day is not null
    when 'yearly' then repeat_day is not null and repeat_month is not null
    else repeat_every is not null and starts_on is not null end);
grant select (repeats, repeat_week, repeat_day, repeat_month, repeat_every, starts_on, ends_on) on public.habits to authenticated;

-- Is this habit planned on this day? The only place that knows.
create function private.planned_on(p_habit public.habits, p_day date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_day >= coalesce(p_habit.starts_on, p_day) and p_day <= coalesce(p_habit.ends_on, p_day)
    and case p_habit.repeats
      when 'weekly' then d.weekday = any (p_habit.weekdays)
      when 'month_weekday' then d.weekday = any (p_habit.weekdays) and case
        when p_habit.repeat_week = 5 then d.number + 7 > d.last -- a week later it is another month
        else (d.number + 6) / 7 = p_habit.repeat_week end -- days 1 to 7 are the first of their kind, 8 to 14 the second
      when 'month_day' then d.number = least(p_habit.repeat_day, d.last)
      when 'yearly' then d.month = p_habit.repeat_month and d.number = least(p_habit.repeat_day, d.last)
      when 'every_days' then (p_day - p_habit.starts_on) % p_habit.repeat_every = 0
      when 'every_weeks' then (p_day - p_habit.starts_on) % (7 * p_habit.repeat_every) = 0
      when 'every_months' then d.number = least(extract(day from p_habit.starts_on)::integer, d.last)
        and (12 * (d.year - extract(year from p_habit.starts_on)::integer)
          + d.month - extract(month from p_habit.starts_on)::integer) % p_habit.repeat_every = 0
    end
  from (select extract(isodow from p_day)::integer as weekday, extract(day from p_day)::integer as number,
    extract(month from p_day)::integer as month, extract(year from p_day)::integer as year,
    extract(day from date_trunc('month', p_day::timestamp) + interval '1 month - 1 day')::integer as last) d
$$;

-- For the list of habits: the next day of each one that does not come every week. Today counts.
create function public.next_days()
returns table (habit_id uuid, day date)
language sql
stable
security definer
set search_path = ''
as $$
  select h.id, (
    select t.today + i from generate_series(0, 1100) as i where private.planned_on(h, t.today + i) order by i limit 1
  )
  from public.habits h, (select private.local_day(auth.uid()) as today) t
  where h.user_id = auth.uid() and h.status = 'active' and (h.repeats <> 'weekly' or h.starts_on > t.today or h.ends_on < t.today)
$$;

-- As before, and the plan can be any of the new ones.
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
    where h.user_id = p_user and h.status = 'active' and private.planned_on(h, v_from + i)
  on conflict do nothing;

  -- Today follows the plan until a habit is done; from then on it is history.
  -- If today was already written down as past (see above), only add what is missing.
  insert into public.habit_days as d
    (habit_id, day, user_id, name, plant, duration_minutes, verification, required, reward_minutes)
  select h.id, v_today, h.user_id, h.name, h.plant, h.duration_minutes, h.verification,
      h.required and private.break_on(h.user_id, v_today) is null, h.reward_minutes
    from public.habits h
    where h.user_id = p_user and h.status = 'active' and private.planned_on(h, v_today)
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
      and not (h.status = 'active' and private.planned_on(h, v_today));

  -- Never move backwards, for the same reason.
  update public.profiles set days_filled_through = v_today - 1
    where user_id = p_user and (days_filled_through is null or days_filled_through < v_today - 1);

  return v_today;
end;
$$;

-- As before, with how often it comes back.
drop function public.save_habit(text, text, integer, smallint[], text, boolean, integer, uuid, text, text, boolean, time, text[], uuid[],
    boolean, boolean);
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
  p_hold_on_breaks boolean default false,
  p_repeats text default 'weekly',
  p_repeat_week integer default null,
  p_repeat_day integer default null,
  p_repeat_month integer default null,
  p_repeat_every integer default null,
  p_starts_on date default null,
  p_ends_on date default null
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
        verification, required, reward_minutes, hold_from, hold_apps, hold_habits, hold_minutes, hold_on_breaks,
        repeats, repeat_week, repeat_day, repeat_month, repeat_every, starts_on, ends_on)
      values (p_id, auth.uid(), private.tidy(p_name), p_plant, private.tidy(p_category), private.tidy(p_description),
        p_duration_minutes, v_weekdays, p_verification, p_required, p_reward_minutes, p_hold_from, p_hold_apps, v_habits,
        p_hold_minutes, p_hold_on_breaks, p_repeats, p_repeat_week, p_repeat_day, p_repeat_month,
        p_repeat_every, p_starts_on, p_ends_on)
      on conflict (id) do update
        set name = excluded.name, plant = excluded.plant, category = excluded.category,
            description = excluded.description, duration_minutes = excluded.duration_minutes,
            weekdays = excluded.weekdays, verification = excluded.verification, required = excluded.required,
            reward_minutes = excluded.reward_minutes, hold_from = excluded.hold_from, hold_apps = excluded.hold_apps,
            hold_habits = excluded.hold_habits, hold_minutes = excluded.hold_minutes,
            hold_on_breaks = excluded.hold_on_breaks, repeats = excluded.repeats, repeat_week = excluded.repeat_week,
            repeat_day = excluded.repeat_day, repeat_month = excluded.repeat_month, repeat_every = excluded.repeat_every,
            starts_on = excluded.starts_on, ends_on = excluded.ends_on, updated_at = now()
        where h.user_id = auth.uid()
      returning id into v_id;
  else
    update public.habits
      set name = private.tidy(p_name), plant = p_plant, category = private.tidy(p_category),
          description = private.tidy(p_description),
          duration_minutes = p_duration_minutes, weekdays = v_weekdays, verification = p_verification,
          required = p_required, reward_minutes = p_reward_minutes, hold_from = p_hold_from, hold_apps = p_hold_apps,
          hold_habits = v_habits, hold_minutes = p_hold_minutes, hold_on_breaks = p_hold_on_breaks,
          repeats = p_repeats, repeat_week = p_repeat_week, repeat_day = p_repeat_day, repeat_month = p_repeat_month,
          repeat_every = p_repeat_every, starts_on = p_starts_on, ends_on = p_ends_on, updated_at = now()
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

-- The same copy of your data as before, with how often a habit comes back.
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
      hold_minutes, hold_on_breaks, repeats, repeat_week, repeat_day, repeat_month, repeat_every, starts_on, ends_on
      from public.habits) t),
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
    'color_days', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day), '[]') from (select day, mood, note, grateful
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

revoke execute on function private.planned_on(public.habits, date), public.next_days(),
  public.save_habit(text, text, integer, smallint[], text, boolean, integer, uuid, text, text, boolean, time, text[], uuid[],
    boolean, boolean, text, integer, integer, integer, integer, date, date)
  from public, anon, authenticated;
grant execute on function public.next_days(),
  public.save_habit(text, text, integer, smallint[], text, boolean, integer, uuid, text, text, boolean, time, text[], uuid[],
    boolean, boolean, text, integer, integer, integer, integer, date, date)
  to authenticated;
