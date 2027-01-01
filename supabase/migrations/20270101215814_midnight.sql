-- Phase 18, the end of the mercy hour: at midnight you are also taken out of an app that is still open.
-- The shortcut adds a reminder for 00:00, exactly as it does for the end of a session.

create table public.mercy_ends (
  user_id uuid primary key references auth.users (id) on delete cascade, -- only the newest night
  app text not null, -- the one opened last
  ends_at timestamptz not null,
  confirmed_at timestamptz, -- the shortcut added its reminder
  opened_at timestamptz -- that reminder went off and opened the pause page
);
comment on table public.mercy_ends is 'The reminder for the end of the mercy hour. Not readable by the app.';
revoke all on public.mercy_ends from anon, authenticated;
alter table public.mercy_ends enable row level security; -- and no policy: no rows for anyone

-- Remembers the app, and gives midnight while no reminder was added yet.
create function private.mercy_end(p_user uuid, p_app text)
returns timestamptz
language sql
set search_path = ''
as $$
  insert into public.mercy_ends as m (user_id, app, ends_at)
    select user_id, p_app, ((now() at time zone timezone)::date + 1)::timestamp at time zone timezone
      from public.profiles where user_id = p_user
    on conflict (user_id) do update set app = excluded.app, ends_at = excluded.ends_at,
      confirmed_at = case when m.ends_at = excluded.ends_at then m.confirmed_at end,
      opened_at = case when m.ends_at = excluded.ends_at then m.opened_at end
    returning case when confirmed_at is null then ends_at end
$$;

-- The mercy hour that is over just now, if its reminder has not done its work yet and the app waits again.
create function private.mercy_over(p_user uuid, p_today date)
returns setof public.mercy_ends
language sql
stable
set search_path = ''
as $$
  select * from public.mercy_ends m
    where m.user_id = p_user and m.confirmed_at is not null and m.opened_at is null
      and now() between m.ends_at - interval '1 minute' and m.ends_at + interval '15 minutes'
      and not exists (select 1 from private.gate_session(p_user, m.app))
      and (now() < m.ends_at or private.gate_missing(p_user, m.app, p_today) is not null)
$$;

-- As before, and the mercy hour has an end.
create or replace function public.gate_status(p_token text, p_app text)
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
  v_church public.church_locks;
  v_end public.mercy_ends;
begin
  update public.gate_devices set last_used_at = now()
    where token_hash = private.fingerprint(p_token) returning user_id into v_user;
  if v_user is null then return jsonb_build_object('answer', 'allow', 'problem', 'unknown token'); end if;
  v_today := private.fill_days(v_user);
  select * into v_church from private.church(v_user);

  -- The reminder for midnight goes off: once, the pause page opens, if that app waits again. Its clock may be
  -- a little ahead of this one, so the last minute counts too.
  if v_app = 'session' then
    select * into v_end from private.mercy_over(v_user, v_today);
    if v_end.user_id is not null then
      update public.mercy_ends set opened_at = now() where user_id = v_user;
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '?mercy=over');
    end if;
  end if;

  if private.mercy(v_user) then
    if v_app = 'reminded' then
      update public.mercy_ends set confirmed_at = now() where user_id = v_user and ends_at > now() and confirmed_at is null;
    elsif v_app = 'session' then
      -- Your session ended, and you may stay. So you also need the reminder for midnight.
      select s.apps[1] into v_app from private.just_ended(v_user, interval '15 minutes') s where s.reminded_at is not null
        order by s.ends_at desc limit 1;
    end if;
    if v_app in ('instagram', 'tiktok', 'pinterest', 'youtube', 'whatsapp') then
      v_ends_at := private.mercy_end(v_user, v_app);
    end if;
    return jsonb_strip_nulls(jsonb_build_object('answer', 'allow',
      'remind_at', to_char(v_ends_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
  end if;

  if v_app = 'session' then
    -- A reminder can be left over from a session you ended early, or go off during the next one. Then nothing
    -- happens. Each session opens the pause page once, so a leftover cannot open it a second time.
    update public.wallet_sessions set pause_opened_at = now()
      where reminded_at is not null and pause_opened_at is null
        and id in (select id from private.just_ended(v_user, interval '15 minutes'));
    if found then
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '?session=over');
    end if;
    -- The same for the 5 minutes of WhatsApp during church time.
    update public.gate_passes set pause_opened_at = now()
      where user_id = v_user and reminded_at is not null and pause_opened_at is null and v_church.user_id is not null
        and open_until between now() - interval '15 minutes' and now();
    if found then
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '?app=whatsapp&needs=church'
        || coalesce('&again=' || private.church_again(v_user, 'whatsapp'), ''));
    end if;
    return jsonb_build_object('answer', 'allow');
  end if;
  if v_app = 'evening' then
    if private.color_due(v_user) is not null then
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '?needs=color');
    end if;
    if exists (select 1 from private.holds(v_user) h where h.hold_apps <> '{}') then
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '?needs=hold');
    end if;
    return jsonb_build_object('answer', 'allow');
  end if;
  if v_app = 'reminded' then
    update public.wallet_sessions set reminded_at = now()
      where user_id = v_user and ends_at > now() and reminded_at is null;
    update public.gate_passes set reminded_at = now()
      where user_id = v_user and open_until > now() and reminded_at is null and v_church.user_id is not null;
    return jsonb_build_object('answer', 'allow');
  end if;
  if v_app is null or v_app not in ('instagram', 'tiktok', 'pinterest', 'youtube', 'whatsapp') then
    return jsonb_build_object('answer', 'allow', 'problem', 'unknown app');
  end if;

  v_missing := private.gate_missing(v_user, v_app, v_today);
  if v_missing is null or v_missing not in ('color', 'hold') and exists (
    select 1 from public.gate_passes where user_id = v_user and app = v_app and open_until > now()
  ) then
    -- An app opened by a session also gets the time for a reminder, until the shortcut confirms
    -- that it added one. Without that confirmation the silent message still comes.
    -- Rounded up to a whole minute, because reminders have no seconds and must not come early.
    select ends_at into v_ends_at from private.gate_session(v_user, v_app) where reminded_at is null;
    if v_church.user_id is not null then -- no session runs now, so it is the 5 minutes that end
      select max(open_until) into v_ends_at from public.gate_passes
        where user_id = v_user and app = v_app and open_until > now() and reminded_at is null;
    end if;
    return jsonb_strip_nulls(jsonb_build_object('answer', 'allow', 'remind_at',
      to_char(date_trunc('minute', v_ends_at + interval '59.999 seconds') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
  end if;

  v_page := v_page || '?app=' || v_app || '&needs=' || v_missing;
  -- The owner's choice: messages stay reachable, everything else stays firm.
  if v_app = 'whatsapp' and v_missing not in ('color', 'hold') then
    delete from public.gate_passes
      where user_id = v_user and coalesce(open_until, created_at) < now() - interval '10 minutes';
    if private.church_again(v_user, v_app) is not null then
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '&again=' || private.church_again(v_user, v_app));
    end if;
    v_code := private.random_code();
    insert into public.gate_passes (code_hash, user_id, app) values (private.fingerprint(v_code), v_user, v_app);
    v_page := v_page || '&pass=' || v_code;
  end if;
  return jsonb_build_object('answer', 'redirect', 'page', v_page);
end;
$$;

revoke execute on function private.mercy_end(uuid, text), private.mercy_over(uuid, date) from public, anon, authenticated;
