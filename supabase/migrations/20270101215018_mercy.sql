-- Phase 18: the mercy hour. From 23:00 until midnight every app opens, whatever is still missing.
-- It costs no minutes, and at midnight all rules are back.

create function private.mercy(p_user uuid)
returns boolean
language sql
stable
set search_path = ''
as $$ select (now() at time zone timezone)::time >= '23:00' from public.profiles where user_id = p_user $$;

-- For the screen.
create function public.mercy_now()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select private.mercy(auth.uid()) $$;

-- As before, with the mercy hour first.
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
begin
  update public.gate_devices set last_used_at = now()
    where token_hash = private.fingerprint(p_token) returning user_id into v_user;
  if v_user is null then return jsonb_build_object('answer', 'allow', 'problem', 'unknown token'); end if;
  v_today := private.fill_days(v_user);
  select * into v_church from private.church(v_user);
  -- Every question gets the same answer now, also a reminder left over from a session.
  if private.mercy(v_user) then return jsonb_build_object('answer', 'allow'); end if;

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

revoke execute on function private.mercy(uuid), public.mercy_now() from public, anon, authenticated;
grant execute on function public.mercy_now() to authenticated;
