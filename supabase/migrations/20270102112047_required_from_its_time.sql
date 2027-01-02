-- Phase 20: a required habit that holds things from a time of day asks for nothing before that time.
-- Until now a required Evening Debrief from 21:30 kept the minutes waiting from the morning on.

-- The required habits that are open at this moment. The one place that decides it, for the gate, the wallet,
-- new sessions and the pause page. A habit without such a time counts from the beginning of the day.
create function private.required_open(p_user uuid, p_today date)
returns setof public.habit_days
language sql
stable
set search_path = ''
as $$
  select d.* from public.habit_days d
    join public.profiles p on p.user_id = d.user_id
    left join public.habits h on h.id = d.habit_id
    where d.user_id = p_user and d.day = p_today and d.required and d.completed_at is null
      and (h.hold_from is null or h.hold_from <= (now() at time zone p.timezone)::time)
$$;
revoke execute on function private.required_open(uuid, date) from public, anon, authenticated;

-- The four below are as before, and ask that function.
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
  if v_mode in ('strict', 'habit_first') and exists (select 1 from private.required_open(p_user, p_today)) then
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
  if exists (select 1 from private.required_open(v_user, v_today)) then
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

create or replace function public.wallet_today()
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
    (select count(*)::integer from private.required_open(t.user_id, t.today)),
    case when t.due is null and t.hold is null then null else t.total end, -- null: nothing is held
    case when t.due is null then t.hold end -- the habit it waits for. Empty for My Year in Color
  from (select p.*, (now() at time zone p.timezone)::date as today, private.color_due(p.user_id) as due,
      (select h.name from private.holds(p.user_id) h where h.hold_minutes order by h.hold_from, h.name limit 1) as hold,
      private.balance(p.user_id) as total from public.profiles p where p.user_id = auth.uid()) t
$$;

create or replace function public.open_habits(p_code text)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  with reason as (
    select user_id, app, needs, private.local_day(user_id) as today from public.gate_reasons
      where code_hash = private.fingerprint(p_code) and created_at > now() - interval '1 hour'
  )
  select h.name from reason r
    join public.habits h on h.user_id = r.user_id
    join public.habit_days d on d.habit_id = h.id and d.day = r.today and d.completed_at is null
    where case r.needs
      when 'hold' then h.id in (
        select w.id from private.holds(r.user_id) w where case when r.app is null then w.hold_apps <> '{}' else r.app = any (w.hold_apps) end)
      when 'habit' then h.status = 'active' and h.id in (
        select g.habit_id from public.gate_app_habits g where g.user_id = r.user_id and g.app = r.app)
      else h.id in (select o.habit_id from private.required_open(r.user_id, r.today) o) end
    order by h.name
$$;
