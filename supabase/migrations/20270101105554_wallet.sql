-- Phase 5: the wallet. Finished habits earn minutes, and sessions spend them.
--
-- There is no stored balance that could go wrong. Every change is a line in
-- wallet_entries, like a bank statement, and the balance is the sum of the lines.

create table public.wallet_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('earned', 'reversed', 'spent', 'refunded', 'expired')),
  minutes integer not null,
  -- Deleting a habit keeps its lines, and the minutes.
  habit_id uuid references public.habits (id) on delete set null,
  label text not null default '',
  created_at timestamptz not null default now(),
  check (case when kind in ('earned', 'refunded') then minutes > 0 else minutes < 0 end)
);
create index wallet_entries_user on public.wallet_entries (user_id, id);
create index wallet_entries_habit on public.wallet_entries (habit_id, day);

create table public.wallet_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('leisure', 'creator')),
  -- What you want to make, and the apps you need for it. Only for Creator Mode.
  purpose text not null default '' check (char_length(purpose) <= 200),
  apps text[] not null default '{}' check (apps <@ '{instagram,tiktok,pinterest,youtube,whatsapp}'::text[]),
  check (case when kind = 'creator' then purpose <> '' and cardinality(apps) > 0
    else purpose = '' and cardinality(apps) = 0 end),
  day date not null,
  planned_minutes integer not null check (planned_minutes between 1 and 1440),
  used_minutes integer not null check (used_minutes between 0 and planned_minutes),
  started_at timestamptz not null default now(),
  -- Moved to the present when you end early. The session is going while this is in the future.
  ends_at timestamptz not null
);
create index wallet_sessions_user on public.wallet_sessions (user_id, ends_at);

comment on table public.wallet_entries is 'Every change to the balance. Lines are only added, never edited.';
comment on table public.wallet_sessions is 'Time set aside for social media, or for creating.';

revoke all on public.wallet_entries, public.wallet_sessions from anon, authenticated;
grant select (id, day, kind, minutes, label) on public.wallet_entries to authenticated;
grant select (id, kind, purpose, apps, day, planned_minutes, used_minutes, started_at, ends_at)
  on public.wallet_sessions to authenticated;
alter table public.wallet_entries enable row level security;
alter table public.wallet_sessions enable row level security;
create policy "Read your own entries" on public.wallet_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read your own sessions" on public.wallet_sessions
  for select to authenticated using ((select auth.uid()) = user_id);

-- The two wallet settings can now be seen. They are changed through save_limits, below.
grant select (daily_limit_minutes, rollover_cap_minutes) on public.profiles to authenticated;

create function private.balance(p_user uuid)
returns integer
language sql
stable
set search_path = ''
as $$ select coalesce(sum(minutes), 0)::integer from public.wallet_entries where user_id = p_user $$;

-- Minutes from earlier days may carry over only up to the cap. What is above it expires.
-- p_late: minutes that arrived after the day had already begun. Then no more than those expire.
create function private.apply_cap(p_user uuid, p_today date, p_late integer default null)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_over integer;
begin
  select coalesce(sum(e.minutes), 0) - p.rollover_cap_minutes into v_over
    from public.profiles p left join public.wallet_entries e
      on e.user_id = p.user_id and (e.day < p_today or (e.day = p_today and e.kind = 'expired'))
    where p.user_id = p_user group by p.rollover_cap_minutes;
  v_over := least(v_over, p_late, private.balance(p_user)); -- least() skips a null
  if v_over > 0 then
    insert into public.wallet_entries (user_id, day, kind, minutes) values (p_user, p_today, 'expired', -v_over);
  end if;
end;
$$;

-- What one habit has earned on one day, after any undoing. Zero if it was finished before the wallet existed.
create function private.earned(p_user uuid, p_habit uuid, p_day date)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(minutes), 0)::integer from public.wallet_entries
    where user_id = p_user and habit_id = p_habit and day = p_day
$$;

-- Runs whenever a habit becomes done or undone, by a tap, a reflection or a timer.
-- One place, so no way of finishing can forget to pay, and none can pay twice.
create function private.pay_habit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_earned integer := private.earned(new.user_id, new.habit_id, new.day);
begin
  if new.completed_at is not null and v_earned = 0 and new.reward_minutes > 0 then
    insert into public.wallet_entries (user_id, day, kind, minutes, habit_id, label)
      values (new.user_id, new.day, 'earned', new.reward_minutes, new.habit_id, new.name);
  elsif new.completed_at is null and v_earned > 0 then
    insert into public.wallet_entries (user_id, day, kind, minutes, habit_id, label)
      values (new.user_id, new.day, 'reversed', -v_earned, new.habit_id, new.name);
  end if;
  return null;
end;
$$;

create trigger pay_habit
  after update of completed_at on public.habit_days
  for each row when ((old.completed_at is null) <> (new.completed_at is null))
  execute function private.pay_habit();

-- As in Phase 4, plus the part about the cap.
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

-- As in Phase 3, but minutes that are already spent cannot be taken back.
create or replace function public.undo_completion(p_id uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.fill_days(auth.uid()) is distinct from p_day then raise exception 'new_day'; end if;
  if private.earned(auth.uid(), p_id, p_day) > private.balance(auth.uid()) then raise exception 'minutes_spent'; end if;
  update public.habit_days set completed_at = null
    where habit_id = p_id and day = p_day and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  perform private.fill_days(auth.uid());
end;
$$;

-- Everything the wallet page needs to know, in one answer.
create function public.wallet_today()
returns table (balance integer, spent_today integer, daily_limit integer, rollover_cap integer, required_left integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select coalesce(sum(e.minutes), 0)::integer from public.wallet_entries e),
    (select coalesce(-sum(e.minutes), 0)::integer from public.wallet_entries e
      where e.kind in ('spent', 'refunded') and e.day = t.today),
    t.daily_limit_minutes,
    t.rollover_cap_minutes,
    (select count(*)::integer from public.habit_days d where d.day = t.today and d.required and d.completed_at is null)
  from (select *, (now() at time zone p.timezone)::date as today
    from (select timezone, daily_limit_minutes, rollover_cap_minutes from public.profiles) p) t
$$;

-- The session that is going, if any. The time left is worked out here, as with timers.
create function public.current_session()
returns table (id uuid, kind text, purpose text, apps text[], planned_minutes integer, seconds_left double precision)
language sql
stable
security invoker
set search_path = ''
as $$
  select s.id, s.kind, s.purpose, s.apps, s.planned_minutes, extract(epoch from s.ends_at - now())::double precision
    from public.wallet_sessions s where s.ends_at > now()
$$;

-- The app chooses the id, so tapping again after a lost reply cannot pay twice.
create function public.start_session(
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
  if p_kind = 'creator' and exists (
    select 1 from public.habit_days where user_id = v_user and day = v_today and required and completed_at is null
  ) then
    raise exception 'habits_first';
  end if;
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

-- Ends a session early and gives back the whole minutes that are left.
-- Does nothing if it is already over.
create function public.end_session(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := private.fill_days(auth.uid());
  v_now timestamptz := clock_timestamp(); -- after the wait, so a second device sees it is over
  v_session public.wallet_sessions;
  v_back integer;
begin
  select * into v_session from public.wallet_sessions where id = p_id and user_id = auth.uid() and ends_at > v_now;
  if not found then return; end if;

  v_back := floor(extract(epoch from v_session.ends_at - v_now) / 60);
  update public.wallet_sessions set ends_at = v_now, used_minutes = planned_minutes - v_back where id = p_id;
  if v_back > 0 then
    -- On the day of the session, so the daily limit gets them back too.
    insert into public.wallet_entries (user_id, day, kind, minutes, label)
      values (auth.uid(), v_session.day, 'refunded', v_back, v_session.purpose);
    if v_session.day < v_today then perform private.apply_cap(auth.uid(), v_today, v_back); end if;
  end if;
end;
$$;

-- Changes one limit or both. What is left out stays as it is.
-- Finished days are closed first, so a new cap never changes last night.
create function public.save_limits(p_daily_limit integer default null, p_rollover_cap integer default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.fill_days(auth.uid());
  update public.profiles set
      daily_limit_minutes = coalesce(p_daily_limit, daily_limit_minutes),
      rollover_cap_minutes = coalesce(p_rollover_cap, rollover_cap_minutes)
    where user_id = auth.uid();
end;
$$;

revoke execute on function public.wallet_today(), public.current_session(),
  public.start_session(uuid, text, integer, text, text[]), public.end_session(uuid),
  public.save_limits(integer, integer) from public, anon;
grant execute on function public.wallet_today(), public.current_session(),
  public.start_session(uuid, text, integer, text, text[]), public.end_session(uuid),
  public.save_limits(integer, integer) to authenticated;
