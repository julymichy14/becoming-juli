-- Phase 5: one quiet notification when a session ends.
--
-- Every minute the database looks for sessions that just ended. If there is one, it wakes
-- the "session-end" function, which asks which devices to tell and sends to them.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- The address a device gave us for sending to it. Whoever knows it could try to send, so nobody can read it.
create table public.push_devices (
  -- Only the push services of Apple, Google, Mozilla and Microsoft, so we can never be made to call another address.
  endpoint text primary key check (
    char_length(endpoint) <= 1000 and endpoint ~
      '^https://([a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
  ),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index push_devices_user on public.push_devices (user_id);
comment on table public.push_devices is 'Devices that asked for the session-end notification. Not readable by the app.';
revoke all on public.push_devices from anon, authenticated;
alter table public.push_devices enable row level security; -- and no policy: no rows for anyone
grant select, delete on public.push_devices to service_role;

alter table public.wallet_sessions add column notified_at timestamptz;

-- Settings that differ between your Mac and the online project. Empty on your Mac, so nothing is ever sent from it.
create table private.settings (name text primary key, value text not null);

create function public.save_push_device(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  insert into public.push_devices (endpoint, user_id) values (p_endpoint, auth.uid())
    on conflict (endpoint) do update set user_id = excluded.user_id; -- someone else signed in on this device
  -- Ten devices are plenty. Without a limit, one account could make us send thousands of messages.
  delete from public.push_devices where user_id = auth.uid() and endpoint <> p_endpoint and endpoint not in (
    select d.endpoint from public.push_devices d where d.user_id = auth.uid() and d.endpoint <> p_endpoint
      order by d.created_at desc limit 9
  );
end;
$$;

create function public.remove_push_device(p_endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$ delete from public.push_devices where endpoint = p_endpoint and user_id = auth.uid() $$;

-- Sessions that ran to their end in the last five minutes and were not announced yet.
-- One that you ended yourself needs no message: it stopped before its planned end.
-- Neither does one that you already followed with a new session.
create function private.ended_sessions()
returns setof public.wallet_sessions
language sql
stable
set search_path = ''
as $$
  select * from public.wallet_sessions s
    where s.notified_at is null and s.ends_at between now() - interval '5 minutes' and now()
      and s.ends_at >= s.started_at + make_interval(mins => s.planned_minutes)
      and not exists (select 1 from public.wallet_sessions n where n.user_id = s.user_id and n.ends_at > now())
$$;

-- For the session-end function only. Marks them first, so nobody is ever told twice.
create function public.claim_ended_sessions()
returns table (endpoint text)
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    update public.wallet_sessions set notified_at = now()
      where notified_at is null and id in (select id from private.ended_sessions()) returning user_id
  )
  select d.endpoint from public.push_devices d where d.user_id in (select user_id from claimed)
$$;

create function private.wake_session_end()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text := (select value from private.settings where name = 'session_end_url');
begin
  if v_url is not null and exists (
    select 1 from private.ended_sessions() s join public.push_devices d on d.user_id = s.user_id
  ) then
    perform net.http_post(url => v_url, body => '{}'::jsonb);
  end if;
end;
$$;

select cron.schedule('session-end', '* * * * *', 'select private.wake_session_end()');
-- Each look is logged. Keep a week, or the log would slowly fill the free plan's storage.
select cron.schedule('tidy-log', '0 3 * * *', $$ delete from cron.job_run_details where start_time < now() - interval '7 days' $$);

revoke execute on function public.save_push_device(text), public.remove_push_device(text),
  public.claim_ended_sessions() from public, anon, authenticated;
grant execute on function public.save_push_device(text), public.remove_push_device(text) to authenticated;
grant execute on function public.claim_ended_sessions() to service_role;
