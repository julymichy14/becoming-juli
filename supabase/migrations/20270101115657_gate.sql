-- Phase 6: the gate. An iPhone shortcut asks "may this app open?", and the database answers.
--
-- The shortcut cannot sign in, so it carries a token: a long random password for that one
-- question. It can read nothing else, and can be taken back in Settings at any time.

-- What each app asks for. An app without a row follows profiles.default_gate_mode.
create table public.gate_apps (
  user_id uuid not null references auth.users (id) on delete cascade,
  app text not null check (app in ('instagram', 'tiktok', 'pinterest', 'youtube', 'whatsapp')),
  mode text not null check (mode in ('strict', 'habit_first', 'earn_your_time', 'specific_habits', 'free')),
  primary key (user_id, app)
);
-- The chosen habits, for specific_habits only.
create table public.gate_app_habits (
  user_id uuid not null,
  app text not null,
  habit_id uuid not null references public.habits (id) on delete cascade,
  primary key (user_id, app, habit_id),
  foreign key (user_id, app) references public.gate_apps (user_id, app) on delete cascade
);
create index gate_app_habits_habit on public.gate_app_habits (habit_id);

create table public.gate_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  token_hash bytea not null unique, -- only a fingerprint, so a copy of this table opens nothing
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index gate_devices_user on public.gate_devices (user_id);

-- "Open anyway for 5 minutes". The pause page may open where you are signed out, so its link carries
-- a one-time code, good for this one button and nothing else.
create table public.gate_passes (
  code_hash bytea primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  app text not null,
  created_at timestamptz not null default now(),
  open_until timestamptz -- empty until the button is pressed
);
create index gate_passes_user on public.gate_passes (user_id, app);

alter table public.wallet_sessions
  add column reminded_at timestamptz, -- the shortcut confirmed that it added a reminder for the end
  add column pause_opened_at timestamptz; -- that reminder went off and opened the pause page

comment on table public.gate_apps is 'What each app asks for before it opens.';
comment on table public.gate_devices is 'iPhones whose shortcut may ask the gate. The token itself is never stored.';
comment on table public.gate_passes is 'One-time codes for "Open anyway". Not readable by the app.';

revoke all on public.gate_apps, public.gate_app_habits, public.gate_devices, public.gate_passes from anon, authenticated;
grant select (app, mode) on public.gate_apps to authenticated;
grant select (app, habit_id) on public.gate_app_habits to authenticated;
grant select (id, name, created_at, last_used_at) on public.gate_devices to authenticated;
alter table public.gate_apps enable row level security;
alter table public.gate_app_habits enable row level security;
alter table public.gate_devices enable row level security;
alter table public.gate_passes enable row level security; -- and no policy: no rows for anyone
create policy "Read your own app rules" on public.gate_apps
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read your own chosen habits" on public.gate_app_habits
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read your own devices" on public.gate_devices
  for select to authenticated using ((select auth.uid()) = user_id);
grant select (default_gate_mode) on public.profiles to authenticated;

-- 64 random characters, far too many to guess.
create function private.random_code()
returns text
language sql
volatile
set search_path = ''
as $$ select encode(extensions.gen_random_bytes(32), 'hex') $$;

create function private.fingerprint(p_code text)
returns bytea
language sql
immutable
set search_path = ''
as $$ select sha256(convert_to(p_code, 'UTF8')) $$;

create function public.save_gate_app(p_app text, p_mode text, p_habit_ids uuid[] default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.profiles where user_id = auth.uid() for update; -- one change at a time
  insert into public.gate_apps (user_id, app, mode) values (auth.uid(), p_app, p_mode)
    on conflict (user_id, app) do update set mode = excluded.mode;
  delete from public.gate_app_habits where user_id = auth.uid() and app = p_app;
  if p_mode = 'specific_habits' then
    insert into public.gate_app_habits (user_id, app, habit_id)
      select auth.uid(), p_app, h.id from public.habits h where h.user_id = auth.uid() and h.id = any (p_habit_ids);
    if not found then raise exception 'habit_needed'; end if;
  end if;
end;
$$;

-- Returns the token. This is the only moment it can be seen.
create function public.connect_device(p_name text)
returns table (device_id uuid, token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := private.random_code();
begin
  if (select count(*) from public.gate_devices where user_id = auth.uid()) >= 10 then
    raise exception 'too_many_devices';
  end if;
  insert into public.gate_devices (user_id, name, token_hash)
    values (auth.uid(), private.tidy(p_name), private.fingerprint(v_token)) returning id into device_id;
  token := v_token;
  return next;
end;
$$;

create function public.disconnect_device(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$ delete from public.gate_devices where id = p_id and user_id = auth.uid() $$;

create function private.gate_mode(p_user uuid, p_app text)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select mode from public.gate_apps where user_id = p_user and app = p_app),
    (select default_gate_mode from public.profiles where user_id = p_user))
$$;

-- The running session that opens this app, if there is one. Creator Mode opens only the apps
-- you said you need, but those whatever their rule.
create function private.gate_session(p_user uuid, p_app text)
returns setof public.wallet_sessions
language sql
stable
set search_path = ''
as $$
  select * from public.wallet_sessions s
    where s.user_id = p_user and s.ends_at > now()
      and case s.kind when 'creator' then p_app = any (s.apps)
        else private.gate_mode(p_user, p_app) in ('strict', 'earn_your_time') end
$$;

-- What is still missing before an app may open: 'habits', 'session', 'habit', or nothing.
create function private.gate_missing(p_user uuid, p_app text, p_today date)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_mode text := private.gate_mode(p_user, p_app);
begin
  -- A session could only start once the habits were done, and its minutes are spent. So it is
  -- enough by itself, also when it runs past midnight and a new day's habits are waiting.
  if exists (select 1 from private.gate_session(p_user, p_app)) then return null; end if;
  if v_mode = 'specific_habits' then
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
  if v_mode in ('strict', 'earn_your_time') then return 'session'; end if;
  return null;
end;
$$;

-- The one question the shortcut asks. p_app is an app's short name, 'reminded' when the shortcut
-- has added a reminder, or 'session' when that reminder went off.
--
-- The shortcut acts only on the word "redirect". Anything else, such as an unknown token or
-- an error, leaves the app open: a fault here must never lock you out.
create function public.gate_status(p_token text, p_app text)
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
  if v_app = 'reminded' then
    update public.wallet_sessions set reminded_at = now()
      where user_id = v_user and ends_at > now() and reminded_at is null;
    return jsonb_build_object('answer', 'allow');
  end if;
  if v_app is null or v_app not in ('instagram', 'tiktok', 'pinterest', 'youtube', 'whatsapp') then
    return jsonb_build_object('answer', 'allow', 'problem', 'unknown app');
  end if;

  v_missing := private.gate_missing(v_user, v_app, v_today);
  if v_missing is null or exists (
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
  if v_app = 'whatsapp' then
    delete from public.gate_passes
      where user_id = v_user and created_at < now() - interval '10 minutes' and coalesce(open_until, now()) <= now();
    v_code := private.random_code();
    insert into public.gate_passes (code_hash, user_id, app) values (private.fingerprint(v_code), v_user, v_app);
    v_page := v_page || '&pass=' || v_code;
  end if;
  return jsonb_build_object('answer', 'redirect', 'page', v_page);
end;
$$;

-- Works signed out. True when the app is now open for five minutes. A code works once, within ten minutes.
create function public.open_anyway(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.gate_passes set open_until = now() + interval '5 minutes'
    where code_hash = private.fingerprint(p_code) and open_until is null and created_at > now() - interval '10 minutes';
  return found;
end;
$$;

-- Sessions that ran to their end within the given time, unless a new one is already going.
create function private.just_ended(p_user uuid, p_within interval)
returns setof public.wallet_sessions
language sql
stable
set search_path = ''
as $$
  select * from public.wallet_sessions s
    where s.user_id = p_user and s.ends_at between now() - p_within and now()
      and s.ends_at >= s.started_at + make_interval(mins => s.planned_minutes)
      and not exists (select 1 from public.wallet_sessions n where n.user_id = s.user_id and n.ends_at > now())
$$;

-- As in Phase 5, but a session with a confirmed reminder needs no message too. No app opened
-- through the gate, or no reminder added, means the message comes.
create or replace function private.ended_sessions()
returns setof public.wallet_sessions
language sql
stable
set search_path = ''
as $$
  select * from public.wallet_sessions s
    where s.notified_at is null and s.reminded_at is null and s.ends_at between now() - interval '5 minutes' and now()
      and s.ends_at >= s.started_at + make_interval(mins => s.planned_minutes)
      and not exists (select 1 from public.wallet_sessions n where n.user_id = s.user_id and n.ends_at > now())
$$;

revoke execute on function public.save_gate_app(text, text, uuid[]), public.connect_device(text),
  public.disconnect_device(uuid), public.gate_status(text, text), public.open_anyway(text)
  from public, anon, authenticated;
grant execute on function public.save_gate_app(text, text, uuid[]), public.connect_device(text),
  public.disconnect_device(uuid) to authenticated;
-- These two carry their own proof, the token or the code.
grant execute on function public.gate_status(text, text), public.open_anyway(text) to anon, authenticated;
