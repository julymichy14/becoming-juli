-- Phase 4: finish a habit with a focus timer.
--
-- Nothing ticks here. A running timer is only the moment it will end, so it stays right
-- while the phone is locked, the app is closed, or another device is used.

alter table public.habits drop constraint habits_verification_check;
alter table public.habits add constraint habits_verification_check
  check (verification in ('check', 'timer', 'reflection'));

-- user_id is the primary key, so each person can have only one timer.
create table public.focus_timers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  habit_id uuid not null,
  day date not null,
  target_minutes integer not null,
  -- Running: when it ends. Paused: how much is left. Always exactly one of the two.
  ends_at timestamptz,
  time_left interval,
  check (num_nonnulls(ends_at, time_left) = 1),
  -- If the habit leaves that day, its timer goes too.
  foreign key (habit_id, day) references public.habit_days (habit_id, day) on delete cascade
);
create index focus_timers_habit_day on public.focus_timers (habit_id, day);
comment on table public.focus_timers is 'The one timer a person has going. Changed only through functions.';

revoke all on public.focus_timers from anon, authenticated;
grant select (habit_id, day, target_minutes, ends_at, time_left) on public.focus_timers to authenticated;
alter table public.focus_timers enable row level security;
create policy "Read your own timer" on public.focus_timers
  for select to authenticated using ((select auth.uid()) = user_id);

-- As in Phase 3, plus the parts about timers.
create or replace function private.fill_days(p_user uuid)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_from date;
begin
  -- "for update" makes a second device wait its turn, so two changes never mix.
  select (now() at time zone timezone)::date, days_filled_through + 1
    into v_today, v_from
    from public.profiles where user_id = p_user for update;
  if v_today is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  v_from := coalesce(v_from, v_today);

  -- A timer that has reached its end finishes its habit, even if the app was closed.
  -- It counts for the day it was started, also when it ran past midnight.
  with ended as (
    delete from public.focus_timers where user_id = p_user and ends_at <= now() returning habit_id, day, ends_at
  )
  update public.habit_days d set completed_at = ended.ends_at
    from ended where d.habit_id = ended.habit_id and d.day = ended.day and d.completed_at is null;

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
  select h.id, v_from + i, h.user_id, h.name, h.plant, h.duration_minutes, h.verification, h.required, h.reward_minutes
    from public.habits h cross join generate_series(0, v_today - v_from - 1) as i
    where h.user_id = p_user and h.status = 'active' and extract(isodow from v_from + i) = any (h.weekdays)
  on conflict do nothing;

  -- Today follows the plan until a habit is done; from then on it is history.
  -- If today was already written down as past (see above), only add what is missing.
  insert into public.habit_days as d
    (habit_id, day, user_id, name, plant, duration_minutes, verification, required, reward_minutes)
  select h.id, v_today, h.user_id, h.name, h.plant, h.duration_minutes, h.verification, h.required, h.reward_minutes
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

-- As in Phase 3, but a timer habit is finished by its timer.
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
  if v_day.verification = 'timer' then raise exception 'timer_needed'; end if;
  if v_day.verification = 'reflection' and v_reflection is null then raise exception 'reflection_needed'; end if;

  update public.habit_days set completed_at = now(), reflection = coalesce(v_reflection, reflection)
    where habit_id = p_id and day = p_day;
end;
$$;

-- The time left is worked out here, so a phone with a wrong clock still shows it correctly.
create function public.current_timer()
returns table (habit_id uuid, day date, name text, target_minutes integer, running boolean, seconds_left double precision)
language sql
stable
security invoker
set search_path = ''
as $$
  select t.habit_id, t.day, d.name, t.target_minutes, t.ends_at is not null,
      greatest(0, extract(epoch from coalesce(t.time_left, t.ends_at - now())))::double precision
    from public.focus_timers t join public.habit_days d on d.habit_id = t.habit_id and d.day = t.day
$$;

create function public.start_timer(p_id uuid, p_day date)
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

  select * into v_timer from public.focus_timers where user_id = auth.uid();
  if found then
    if v_timer.habit_id = p_id and v_timer.day = p_day then return; end if; -- a double tap changes nothing
    raise exception 'other_timer';
  end if;

  insert into public.focus_timers (user_id, habit_id, day, target_minutes, ends_at)
    values (auth.uid(), p_id, p_day, v_day.duration_minutes, now() + make_interval(mins => v_day.duration_minutes));
end;
$$;

-- These three name the habit, so an old screen can never touch a newer timer.
-- If that timer is already gone they do nothing, and the app shows what is true now.

create function public.pause_timer(p_id uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.fill_days(auth.uid());
  update public.focus_timers set time_left = ends_at - now(), ends_at = null
    where user_id = auth.uid() and habit_id = p_id and day = p_day and ends_at is not null;
end;
$$;

create function public.resume_timer(p_id uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.fill_days(auth.uid());
  update public.focus_timers set ends_at = now() + time_left, time_left = null
    where user_id = auth.uid() and habit_id = p_id and day = p_day and time_left is not null;
end;
$$;

create function public.stop_timer(p_id uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.fill_days(auth.uid());
  delete from public.focus_timers where user_id = auth.uid() and habit_id = p_id and day = p_day;
end;
$$;

revoke execute on function public.current_timer(), public.start_timer(uuid, date), public.pause_timer(uuid, date),
  public.resume_timer(uuid, date), public.stop_timer(uuid, date) from public, anon;
grant execute on function public.current_timer(), public.start_timer(uuid, date), public.pause_timer(uuid, date),
  public.resume_timer(uuid, date), public.stop_timer(uuid, date) to authenticated;
