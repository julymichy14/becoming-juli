-- Phase 2: one settings row per person, readable and editable only by that person.

-- Start closed. New tables and functions are invisible to the app until a
-- migration grants access on purpose.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated;
alter default privileges for role postgres
  revoke execute on functions from public;

-- Helper functions live here. The web API only serves "public", so nobody can call them directly.
create schema private;

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  timezone text not null default 'UTC',
  daily_limit_minutes integer not null default 60 check (daily_limit_minutes between 0 and 1440),
  rollover_cap_minutes integer not null default 60 check (rollover_cap_minutes between 0 and 1440),
  default_gate_mode text not null default 'strict'
    check (default_gate_mode in ('strict', 'habit_first', 'earn_your_time', 'free')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Personal settings. One row per account, created automatically.';

-- Two locks. Grants decide which columns can be touched at all;
-- row level security decides which rows.
revoke all on public.profiles from anon, authenticated;
-- The other settings are opened up in the phases that use them.
grant select (user_id, timezone) on public.profiles to authenticated;
grant update (timezone) on public.profiles to authenticated;

alter table public.profiles enable row level security;

create policy "Read your own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Edit your own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- "security definer" runs with the owner's rights, because the sign-up service may
-- not write to profiles itself. The empty search_path stops look-alike tables being used.
create function private.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id);
  return new;
end;
$$;

create trigger create_profile_for_new_user
  after insert on auth.users
  for each row execute function private.create_profile();

-- Later phases use the timezone to decide when a day starts, so it must be a real one.
create function private.check_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Unknown timezone: %', new.timezone using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger check_profile
  before insert or update on public.profiles
  for each row execute function private.check_profile();
