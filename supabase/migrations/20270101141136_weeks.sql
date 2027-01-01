-- Phase 9: the Sunday Letter. Finished weeks are kept for good.
--
-- "habit_days" says what happened each day, but deleting a habit deletes its days as well.
-- So when a week is over, its totals are copied into the two tables below, and nothing that
-- happens to a habit afterwards can change them. A week is named by its Monday.

create table public.weeks (
  user_id uuid not null references auth.users (id) on delete cascade,
  week date not null check (extract(isodow from week) = 1),
  days integer not null, -- how many days had something planned or done
  minutes_earned integer not null,
  minutes_spent integer not null,
  primary key (user_id, week) -- so a week can never be kept twice
);

create table public.week_habits (
  user_id uuid not null references auth.users (id) on delete cascade,
  week date not null check (extract(isodow from week) = 1),
  habit_id uuid not null, -- on purpose not linked to "habits": the habit may be gone
  -- Copied from the habit
  name text not null,
  plant text not null,
  category text not null,
  planned integer not null, -- rest days and vacations do not count, unless you did it anyway
  done integer not null check (done between 0 and planned),
  minutes integer not null, -- only from focus timers, because nothing else is measured
  primary key (user_id, week, habit_id)
);

comment on table public.weeks is 'One row per finished week. Written once, never changed.';
comment on table public.week_habits is 'What each habit did in that week. Written once, never changed.';
revoke all on public.weeks, public.week_habits from anon, authenticated;
grant select (week, days, minutes_earned, minutes_spent) on public.weeks to authenticated;
grant select (week, habit_id, name, plant, category, planned, done, minutes) on public.week_habits to authenticated;
alter table public.weeks enable row level security;
alter table public.week_habits enable row level security;
create policy "Read your own weeks" on public.weeks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read your own week habits" on public.week_habits
  for select to authenticated using ((select auth.uid()) = user_id);

-- The Monday of the week a day is in.
create function private.monday(p_day date)
returns date
language sql
immutable
set search_path = ''
as $$ select p_day - (extract(isodow from p_day)::integer - 1) $$;

-- A letter opens on Sunday at 18:00, by the person's own clock.
create function private.letter_is_open(p_week date, p_local_time timestamp)
returns boolean
language sql
immutable
set search_path = ''
as $$ select p_local_time >= p_week + 6 + time '18:00' $$;

-- Weeks with habits in them that are not kept yet.
create function private.open_weeks(p_user uuid)
returns setof date
language sql
stable
set search_path = ''
as $$
  select private.monday(day) from public.habit_days where user_id = p_user
  union select week from public.week_habits where user_id = p_user
  except select week from public.weeks where user_id = p_user
$$;

-- Adds up one week that is not kept yet, per habit.
create function private.count_habits(p_user uuid, p_week date)
returns setof public.week_habits
language sql
stable
set search_path = ''
as $$
  select p_user, p_week, d.habit_id,
      (array_agg(d.name order by d.day desc))[1], -- as it was on its last day that week
      (array_agg(d.plant order by d.day desc))[1],
      h.category,
      count(*)::integer,
      count(d.completed_at)::integer,
      coalesce(sum(d.duration_minutes) filter (where d.completed_at is not null and d.verification = 'timer'), 0)::integer
    from public.habit_days d join public.habits h on h.id = d.habit_id
    where d.user_id = p_user and d.day between p_week and p_week + 6
      and (d.completed_at is not null or private.break_on(p_user, d.day) is null)
    group by d.habit_id, h.category
  -- Habits that were deleted during the week
  union all select * from public.week_habits where user_id = p_user and week = p_week
$$;

create function private.count_week(p_user uuid, p_week date)
returns public.weeks
language sql
stable
set search_path = ''
as $$
  select p_user, p_week,
    (select count(distinct d.day)::integer from public.habit_days d
      where d.user_id = p_user and d.day between p_week and p_week + 6
        and (d.completed_at is not null or private.break_on(p_user, d.day) is null)),
    coalesce(sum(minutes) filter (where kind in ('earned', 'reversed')), 0)::integer,
    coalesce(-sum(minutes) filter (where kind in ('spent', 'refunded')), 0)::integer
  from public.wallet_entries where user_id = p_user and day between p_week and p_week + 6
$$;

-- Keeps every week that can no longer change. It waits while:
--  * it is still Sunday somewhere on earth, because traveling west can bring Sunday back;
--  * a timer or session from that week is not over yet, because it still adds something.
create function private.keep_weeks(p_user uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_week date;
begin
  for v_week in
    select w from private.open_weeks(p_user) w
      where w + 7 <= (now() at time zone interval '-12:00')::date
        and not exists (select 1 from public.focus_timers where user_id = p_user and day between w and w + 6)
        and not exists (
          select 1 from public.wallet_sessions where user_id = p_user and day between w and w + 6 and ends_at > now())
  loop
    insert into public.week_habits select * from private.count_habits(p_user, v_week) on conflict do nothing;
    insert into public.weeks select * from private.count_week(p_user, v_week);
  end loop;
end;
$$;

-- As before, and it also keeps the weeks that are over. The app asks this whenever it opens.
create or replace function public.ensure_today()
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := private.fill_days(auth.uid()); -- also makes a second device wait its turn
begin
  perform private.keep_weeks(auth.uid());
  return v_today;
end;
$$;

-- As before, but what bloomed in a week that is not kept yet stays in that week's bouquet.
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
  delete from public.habits where id = p_id and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
end;
$$;

-- The letters that can be read, newest first: the last twelve, or one week and the week before it.
-- A week that is not kept yet is counted on the spot.
create function public.letters(p_week date default null)
returns table (week date, can_change boolean, days integer, minutes_earned integer, minutes_spent integer, habits jsonb)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := auth.uid();
  v_today date := public.ensure_today();
  v_local timestamp := (select now() at time zone p.timezone from public.profiles p where p.user_id = v_user);
begin
  return query
    with readable as (
      select w.* from public.weeks w where w.user_id = v_user
      union all
      select c.* from private.open_weeks(v_user) o cross join private.count_week(v_user, o) c
        where private.letter_is_open(o, v_local)
    )
    select r.week, v_today <= r.week + 6, r.days, r.minutes_earned, r.minutes_spent,
        (select coalesce(jsonb_agg(to_jsonb(h) - 'user_id' - 'week' order by h.done desc, h.name, h.habit_id), '[]')
          from (
            select * from public.week_habits k where k.user_id = v_user and k.week = r.week
              and exists (select 1 from public.weeks w where w.user_id = v_user and w.week = r.week)
            union all
            select * from private.count_habits(v_user, r.week)
              where not exists (select 1 from public.weeks w where w.user_id = v_user and w.week = r.week)
          ) h)
      from readable r
      where p_week is null or r.week in (p_week, p_week - 7)
      order by r.week desc
      limit 12;
end;
$$;

-- The same copy of your data as before, with the finished weeks in it.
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
    'breaks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.starts_on), '[]') from (select id, kind, starts_on, ends_on
      from public.breaks) t),
    'journal', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]') from (select id, day, prompt, body,
      created_at, updated_at from public.journal_entries) t),
    'weeks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.week), '[]') from (select w.week, w.days, w.minutes_earned,
      w.minutes_spent, array(select to_jsonb(h) from (select k.name, k.plant, k.category, k.planned, k.done, k.minutes
        from public.week_habits k where k.week = w.week order by k.name) h) as habits from public.weeks w) t),
    'app_rules', (select coalesce(jsonb_agg(to_jsonb(t) order by t.app), '[]') from (select a.app, a.mode,
      array(select h.habit_id from public.gate_app_habits h where h.app = a.app) as habit_ids from public.gate_apps a) t)
  )
$$;

revoke execute on function public.letters(date) from public, anon, authenticated;
grant execute on function public.letters(date) to authenticated;
