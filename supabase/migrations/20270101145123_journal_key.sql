-- A key for the journal, and minutes for writing in German.

-- 1. The key. It is a real lock: while the journal is closed, the database gives out no entries.
--    It is not encryption, so whoever runs the database could still read them.
create table public.journal_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  key_hash text not null, -- scrambled on purpose by a slow method, because a short key is easy to guess
  wrong_tries integer not null default 0,
  wait_until timestamptz,
  -- Open for one signed-in device at a time. Opening it on the Mac closes it on the iPhone.
  open_session text,
  open_until timestamptz
);
comment on table public.journal_keys is 'The key of each journal. Not readable by the app.';
revoke all on public.journal_keys from anon, authenticated;
alter table public.journal_keys enable row level security; -- and no policy: no rows for anyone

-- True without a key, or when this device opened the journal less than ten minutes ago.
create function public.journal_is_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.journal_keys where user_id = auth.uid()
      and (open_session = auth.jwt() ->> 'session_id' and open_until > now()) is not true)
$$;

alter policy "Read your own entries" on public.journal_entries
  using ((select auth.uid()) = user_id and (select public.journal_is_open()));

-- 'none', 'closed' or 'open'. The app asks this before it reads, which keeps the journal open ten minutes longer.
create function public.journal_lock()
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.journal_keys where user_id = auth.uid()) then return 'none'; end if;
  if not public.journal_is_open() then return 'closed'; end if;
  update public.journal_keys set open_until = now() + interval '10 minutes' where user_id = auth.uid();
  return 'open';
end;
$$;

-- 'open', 'wrong', or 'wait' for five minutes after five wrong tries.
-- It answers with a word, because raising an error would also undo the counting.
create function public.open_journal(p_key text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key public.journal_keys;
begin
  select * into v_key from public.journal_keys where user_id = auth.uid() for update; -- one try at a time
  if not found then return 'open'; end if;
  if v_key.wait_until > clock_timestamp() then return 'wait'; end if;
  if v_key.key_hash = extensions.crypt(p_key, v_key.key_hash) then
    update public.journal_keys set wrong_tries = 0, wait_until = null,
        open_session = auth.jwt() ->> 'session_id', open_until = now() + interval '10 minutes'
      where user_id = auth.uid();
    return 'open';
  end if;
  if v_key.wrong_tries >= 4 then
    update public.journal_keys set wrong_tries = 0, wait_until = clock_timestamp() + interval '5 minutes'
      where user_id = auth.uid();
    return 'wait';
  end if;
  update public.journal_keys set wrong_tries = wrong_tries + 1 where user_id = auth.uid();
  return 'wrong';
end;
$$;

create function public.close_journal()
returns void
language sql
security definer
set search_path = ''
as $$ update public.journal_keys set open_session = null, open_until = null where user_id = auth.uid() $$;

-- A first key, or another one. The journal must be open, so nobody can replace a key they do not have.
create function public.set_journal_key(p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.journal_is_open() then raise exception 'journal_closed'; end if;
  if (p_key ~ '^[0-9]{4,8}$') is not true then raise exception 'key_format'; end if;
  insert into public.journal_keys (user_id, key_hash, open_session, open_until)
    values (auth.uid(), extensions.crypt(p_key, extensions.gen_salt('bf', 10)),
      auth.jwt() ->> 'session_id', now() + interval '10 minutes')
    on conflict (user_id) do update set key_hash = excluded.key_hash;
end;
$$;

-- Takes the key off. Without the key, you need to have typed your password in the last five minutes:
-- the sign-in itself says when that was.
create function public.remove_journal_key()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.journal_is_open() and not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) a
      where a ->> 'method' = 'password' and to_timestamp((a ->> 'timestamp')::double precision) > now() - interval '5 minutes'
  ) then
    raise exception 'journal_closed';
  end if;
  delete from public.journal_keys where user_id = auth.uid();
end;
$$;

-- As before, but a closed journal loses nothing.
create or replace function public.delete_entry(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.journal_is_open() then raise exception 'journal_closed'; end if;
  delete from public.journal_entries where id = p_id and user_id = auth.uid();
end;
$$;

-- 2. Writing in German earns minutes: one for every correct sentence, minus one for every mistake.
--    The "check-german" function reads the entry and asks the checker. Only it can call pay_german.
create table public.german_checks (
  entry_id uuid primary key, -- on purpose not linked: deleting an entry does not make room for another
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  correct integer not null check (correct >= 0),
  mistakes integer not null check (mistakes >= 0),
  minutes integer not null check (minutes >= 0),
  created_at timestamptz not null default now()
);
create index german_checks_user on public.german_checks (user_id, day);
comment on table public.german_checks is 'The first check of each entry, which decides its minutes. Holds no words.';
revoke all on public.german_checks from anon, authenticated;
grant select (entry_id, day, correct, mistakes, minutes) on public.german_checks to authenticated;
alter table public.german_checks enable row level security;
create policy "Read your own German checks" on public.german_checks
  for select to authenticated using ((select auth.uid()) = user_id);

-- The only place that says how many entries and minutes a day can earn.
create function private.german_terms(out entries integer, out minutes integer)
language sql
immutable
set search_path = ''
as $$ select 2, 10 $$;

-- What today can still earn, and what this entry earned (null if it was never checked).
create function public.german_today(p_entry uuid)
returns table (today date, entries_left integer, minutes_left integer, earned integer)
language sql
stable
security definer
set search_path = ''
as $$
  select d.today,
      greatest(t.entries - count(c.entry_id) filter (where c.minutes > 0), 0)::integer,
      greatest(t.minutes - coalesce(sum(c.minutes), 0), 0)::integer,
      (select e.minutes from public.german_checks e where e.entry_id = p_entry and e.user_id = auth.uid())
    from (select (now() at time zone timezone)::date as today from public.profiles where user_id = auth.uid()) d
      cross join private.german_terms() t
      left join public.german_checks c on c.user_id = auth.uid() and c.day = d.today
    group by d.today, t.entries, t.minutes
$$;

-- Writes down the first check of an entry and pays it. Checking again changes nothing.
-- Returns the minutes of this check, or null if this check could not earn: an entry of another day,
-- one that was checked before, or two entries have earned today.
create function public.pay_german(p_user uuid, p_entry uuid, p_correct integer, p_mistakes integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := private.fill_days(p_user); -- also makes a second check wait its turn
  v_minutes integer;
begin
  if not exists (select 1 from public.journal_entries where id = p_entry and user_id = p_user and day = v_today)
    or exists (select 1 from public.german_checks where entry_id = p_entry) then
    return null;
  end if;
  select least(greatest(p_correct - p_mistakes, 0), t.minutes - coalesce(sum(c.minutes), 0))
    into v_minutes
    from private.german_terms() t left join public.german_checks c on c.user_id = p_user and c.day = v_today
    group by t.entries, t.minutes
    having count(c.entry_id) filter (where c.minutes > 0) < t.entries;
  if v_minutes is null then return null; end if;

  insert into public.german_checks (entry_id, user_id, day, correct, mistakes, minutes)
    values (p_entry, p_user, v_today, p_correct, p_mistakes, v_minutes);
  if v_minutes > 0 then
    insert into public.wallet_entries (user_id, day, kind, minutes, label)
      values (p_user, v_today, 'earned', v_minutes, 'German');
  end if;
  return v_minutes;
end;
$$;

-- The same copy as before. While the journal is closed it says null there, and the app asks you to open it first.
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

revoke execute on function public.journal_is_open(), public.journal_lock(), public.open_journal(text), public.close_journal(),
  public.set_journal_key(text), public.remove_journal_key(), public.german_today(uuid), public.pay_german(uuid, uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function public.journal_is_open(), public.journal_lock(), public.open_journal(text), public.close_journal(),
  public.set_journal_key(text), public.remove_journal_key(), public.german_today(uuid) to authenticated;
grant execute on function public.pay_german(uuid, uuid, integer, integer) to service_role;
