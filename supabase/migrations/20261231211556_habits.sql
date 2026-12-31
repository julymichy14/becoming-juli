-- Phase 3: habits, and one row per habit per scheduled day.
--
-- "habits" is the plan as it is now. "habit_days" is what the plan was on each day.
-- Before any change to the plan, private.fill_days() writes down the days that have
-- already passed. That is why editing a habit cannot rewrite history.

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  plant text not null check (plant in ('olive', 'fern', 'cosmos', 'lavender')),
  category text not null default '' check (char_length(category) <= 40),
  description text not null default '' check (char_length(description) <= 500),
  duration_minutes integer not null check (duration_minutes between 1 and 480),
  -- 1 is Monday, 7 is Sunday
  weekdays smallint[] not null
    check (cardinality(weekdays) between 1 and 7 and weekdays <@ '{1,2,3,4,5,6,7}'::smallint[]),
  -- Phase 4 adds 'timer'.
  verification text not null check (verification in ('check', 'reflection')),
  required boolean not null,
  reward_minutes integer not null check (reward_minutes between 0 and 240),
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index habits_user on public.habits (user_id);

create table public.habit_days (
  habit_id uuid not null references public.habits (id) on delete cascade,
  day date not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Copied from the habit on that day
  name text not null,
  plant text not null,
  duration_minutes integer not null,
  verification text not null,
  required boolean not null,
  reward_minutes integer not null,
  -- Empty means not done. A past day that was not done is simply still empty.
  completed_at timestamptz,
  reflection text check (char_length(reflection) between 1 and 2000),
  primary key (habit_id, day)
);
create index habit_days_user_day on public.habit_days (user_id, day);

comment on table public.habits is 'The plan as it is now. Changed only through functions.';
comment on table public.habit_days is 'One snapshot per habit per scheduled day. Changed only through functions.';

-- The browser may read its own rows. It may not write: the functions below do that.
revoke all on public.habits, public.habit_days from anon, authenticated;
grant select (id, name, plant, category, description, duration_minutes, weekdays, verification, required,
  reward_minutes, status, created_at) on public.habits to authenticated;
grant select (habit_id, day, name, plant, duration_minutes, verification, required, reward_minutes,
  completed_at, reflection) on public.habit_days to authenticated;

alter table public.habits enable row level security;
alter table public.habit_days enable row level security;
create policy "Read your own habits" on public.habits
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read your own days" on public.habit_days
  for select to authenticated using ((select auth.uid()) = user_id);

-- The last day that is fully written down. Empty until the first visit.
alter table public.profiles add column days_filled_through date;

-- Removes spaces and blank lines from both ends.
create function private.tidy(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$ select pg_catalog.regexp_replace(p_text, '^\s+|\s+$', '', 'g') $$;

-- Writes down every day since the last visit, brings today in line with the plan,
-- and returns today's date in the person's own timezone. Safe to run any number of times.
create function private.fill_days(p_user uuid)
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

  -- Traveling west can make "today" an earlier date again. Forget unfinished rows for
  -- the days ahead; they are made again, from the plan at that time, when the day comes.
  -- A row that holds written words is never deleted, here or below.
  delete from public.habit_days
    where user_id = p_user and day > v_today and completed_at is null and reflection is null;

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

-- The functions the app may call. Each one uses auth.uid(), so nobody can act for someone else.

create function public.ensure_today()
returns date
language sql
security definer
set search_path = ''
as $$ select private.fill_days(auth.uid()) $$;

-- Changes a habit, or adds one when p_is_new. The app chooses the id of a new habit, so if
-- the reply gets lost and you tap again, the same habit is saved again instead of a second one.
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
  p_is_new boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_weekdays smallint[] := array(select distinct unnest(p_weekdays) order by 1);
begin
  perform private.fill_days(auth.uid()); -- write down the past with the old plan first

  if p_is_new then
    insert into public.habits as h (id, user_id, name, plant, category, description, duration_minutes, weekdays,
        verification, required, reward_minutes)
      values (p_id, auth.uid(), private.tidy(p_name), p_plant, private.tidy(p_category), private.tidy(p_description),
        p_duration_minutes, v_weekdays, p_verification, p_required, p_reward_minutes)
      on conflict (id) do update
        set name = excluded.name, plant = excluded.plant, category = excluded.category,
            description = excluded.description, duration_minutes = excluded.duration_minutes,
            weekdays = excluded.weekdays, verification = excluded.verification, required = excluded.required,
            reward_minutes = excluded.reward_minutes, updated_at = now()
        where h.user_id = auth.uid()
      returning id into v_id;
  else
    update public.habits
      set name = private.tidy(p_name), plant = p_plant, category = private.tidy(p_category),
          description = private.tidy(p_description),
          duration_minutes = p_duration_minutes, weekdays = v_weekdays, verification = p_verification,
          required = p_required, reward_minutes = p_reward_minutes, updated_at = now()
      where id = p_id and user_id = auth.uid()
      returning id into v_id;
  end if;
  if v_id is null then raise exception 'not_found'; end if;

  perform private.fill_days(auth.uid()); -- then bring today in line with the new plan
  return v_id;
end;
$$;

create function public.set_habit_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.fill_days(auth.uid());
  update public.habits set status = p_status, updated_at = now() where id = p_id and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  perform private.fill_days(auth.uid());
end;
$$;

-- Removes the habit and all its days.
create function public.delete_habit(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.fill_days(auth.uid());
  delete from public.habits where id = p_id and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
end;
$$;

-- p_day is the day on the person's screen. If midnight has passed since, nothing is
-- saved and the app shows the new day instead.
create function public.complete_habit(p_id uuid, p_day date, p_reflection text default null)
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
  if v_day.verification = 'reflection' and v_reflection is null then raise exception 'reflection_needed'; end if;

  update public.habit_days set completed_at = now(), reflection = coalesce(v_reflection, reflection)
    where habit_id = p_id and day = p_day;
end;
$$;

-- Keeps the written reflection, so undoing by accident loses nothing.
create function public.undo_completion(p_id uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.fill_days(auth.uid()) is distinct from p_day then raise exception 'new_day'; end if;
  update public.habit_days set completed_at = null
    where habit_id = p_id and day = p_day and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  perform private.fill_days(auth.uid());
end;
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.ensure_today(),
  public.save_habit(text, text, integer, smallint[], text, boolean, integer, uuid, text, text, boolean),
  public.set_habit_status(uuid, text),
  public.delete_habit(uuid),
  public.complete_habit(uuid, date, text),
  public.undo_completion(uuid, date)
  to authenticated;
