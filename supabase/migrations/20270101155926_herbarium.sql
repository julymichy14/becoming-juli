-- The Herbarium: looking back by day, month, year and habit.

-- Deleting a habit deletes its days and reflections. What was planned and what
-- bloomed is kept here, so the past stays as it was.
create table public.kept_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  habit_id uuid not null, -- on purpose not linked to "habits": the habit is gone
  name text not null,
  plant text not null,
  category text not null,
  done boolean not null,
  primary key (user_id, day, habit_id)
);
comment on table public.kept_days is 'The days of deleted habits, without the reflections. Written once, never changed.';
revoke all on public.kept_days from anon, authenticated;
grant select (day, habit_id, name, plant, category, done) on public.kept_days to authenticated;
alter table public.kept_days enable row level security;
create policy "Read your own kept days" on public.kept_days
  for select to authenticated using ((select auth.uid()) = user_id);

-- As before, and the flowers are kept.
create or replace function public.delete_habit(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.fill_days(auth.uid());
  perform private.keep_weeks(auth.uid());
  insert into public.week_habits
    select c.* from private.open_weeks(auth.uid()) w cross join private.count_habits(auth.uid(), w) c
      where c.habit_id = p_id and c.done > 0
    on conflict do nothing;
  insert into public.kept_days (user_id, day, habit_id, name, plant, category, done)
    select d.user_id, d.day, d.habit_id, d.name, d.plant, h.category, d.completed_at is not null
      from public.habit_days d join public.habits h on h.id = d.habit_id
      where d.habit_id = p_id and d.user_id = auth.uid()
        -- Today was not missed, only deleted
        and (d.completed_at is not null or private.break_on(d.user_id, d.day) is null and d.day <
          (select (now() at time zone p.timezone)::date from public.profiles p where p.user_id = d.user_id));
  delete from public.habits where id = p_id and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
end;
$$;

-- Every finished habit of one person, also of habits that are gone.
create function private.blooms(p_user uuid)
returns table (day date, habit_id uuid, name text, plant text, category text)
language sql
stable
set search_path = ''
as $$
  select d.day, d.habit_id, d.name, d.plant, h.category
    from public.habit_days d join public.habits h on h.id = d.habit_id
    where d.user_id = p_user and d.completed_at is not null
  union all
  select k.day, k.habit_id, k.name, k.plant, k.category from public.kept_days k where k.user_id = p_user and k.done
$$;

-- The days of a year on which something bloomed. One row for each day, because the web API stops at 1000 rows.
create function public.bloom_year(p_year integer)
returns table (day date, habits jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select b.day, jsonb_agg(jsonb_build_object('habit_id', b.habit_id, 'name', b.name, 'plant', b.plant) order by b.name, b.habit_id)
    from private.blooms(auth.uid()) b
    where b.day between make_date(p_year, 1, 1) and make_date(p_year, 12, 31)
    group by b.day order by b.day
$$;

-- Minutes and journal pages of each month. Only the number of pages, so a closed journal stays closed.
create function public.month_totals(p_year integer)
returns table (month integer, earned integer, used integer, pages integer)
language sql
stable
security definer
set search_path = ''
as $$
  select m, coalesce(w.earned, 0)::integer, coalesce(w.used, 0)::integer, coalesce(j.pages, 0)::integer
  from generate_series(1, 12) m
    left join (
      select extract(month from day)::integer as month,
          sum(minutes) filter (where kind in ('earned', 'reversed')) as earned,
          -sum(minutes) filter (where kind in ('spent', 'refunded')) as used
        from public.wallet_entries
        where user_id = auth.uid() and day between make_date(p_year, 1, 1) and make_date(p_year, 12, 31) group by 1) w on w.month = m
    left join (
      select extract(month from day)::integer as month, count(*) as pages from public.journal_entries
        where user_id = auth.uid() and day between make_date(p_year, 1, 1) and make_date(p_year, 12, 31) group by 1) j on j.month = m
  order by m
$$;

-- Planned and finished habits of each day that is over, for the statistics of a year. Breaks do not count, as in the
-- letters. Six days of the next year come along, so the last week is whole.
create function public.day_totals(p_year integer)
returns table (day date, planned integer, done integer)
language sql
stable
security definer
set search_path = ''
as $$
  select t.day, count(*)::integer, (count(*) filter (where t.done))::integer
  from (
    select d.day, d.completed_at is not null as done from public.habit_days d
      where d.user_id = auth.uid() and (d.completed_at is not null or private.break_on(d.user_id, d.day) is null)
    union all
    select k.day, k.done from public.kept_days k where k.user_id = auth.uid()
  ) t
  where t.day between make_date(p_year, 1, 1) and make_date(p_year, 12, 31) + 6
    and t.day < (select (now() at time zone p.timezone)::date from public.profiles p where p.user_id = auth.uid())
  group by t.day order by t.day
$$;

-- One habit, week by week, newest first. Rest days and vacations do not count, as in the letters.
create function public.habit_story(p_habit uuid)
returns table (week date, name text, plant text, planned integer, done integer, total integer, first_day date)
language sql
stable
security definer
set search_path = ''
as $$
  with story as (
    select k.* from public.week_habits k join public.weeks w using (user_id, week) where k.user_id = auth.uid()
    union all
    select c.* from private.open_weeks(auth.uid()) o cross join private.count_habits(auth.uid(), o) c
  ), sums as (
    select count(*)::integer as total, min(day) as first_day from private.blooms(auth.uid()) where habit_id = p_habit
  )
  select s.week, s.name, s.plant, s.planned, s.done, sums.total, sums.first_day
    from story s cross join sums where s.habit_id = p_habit order by s.week desc limit 52
$$;

-- Round numbers and the day each was reached. Only things that were written down, nothing that is guessed.
create function public.milestones()
returns table (kind text, total integer, next integer, reached jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with events as (
    select 'bloom' as kind, day from private.blooms(auth.uid())
    union all select 'color', day from public.color_days where user_id = auth.uid()
    union all select 'page', day from public.journal_entries where user_id = auth.uid()
  ), numbered as (
    select e.kind, e.day, row_number() over (partition by e.kind order by e.day) as number from events e
  ), goals as (
    select unnest(array[1, 10, 25, 50, 100, 250, 365, 500, 1000, 2500, 5000]) as goal
  )
  select n.kind, max(n.number)::integer, (select min(goal) from goals where goal > max(n.number)),
      coalesce(jsonb_agg(jsonb_build_object('number', n.number, 'day', n.day) order by n.number desc)
        filter (where n.number in (select goal from goals)), '[]')
    from numbered n group by n.kind order by n.kind
$$;

-- The same copy of your data as before, with the kept flowers.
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

revoke execute on function public.bloom_year(integer), public.month_totals(integer), public.day_totals(integer), public.habit_story(uuid), public.milestones()
  from public, anon, authenticated;
grant execute on function public.bloom_year(integer), public.month_totals(integer), public.day_totals(integer), public.habit_story(uuid), public.milestones()
  to authenticated;
