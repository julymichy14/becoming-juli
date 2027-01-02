-- Phase 19: the pause page names the habits that are still open, and Snapchat is one of the apps.

-- 1. Snapchat.
alter table public.gate_apps drop constraint gate_apps_app_check;
alter table public.gate_apps add constraint gate_apps_app_check
  check (app in ('instagram', 'tiktok', 'pinterest', 'youtube', 'snapchat', 'whatsapp'));
alter table public.wallet_sessions drop constraint wallet_sessions_apps_check;
alter table public.wallet_sessions add constraint wallet_sessions_apps_check
  check (apps <@ '{instagram,tiktok,pinterest,youtube,snapchat,whatsapp}'::text[]);
alter table public.habits drop constraint habits_hold_apps_check;
alter table public.habits add constraint habits_hold_apps_check
  check (hold_apps <@ '{instagram,tiktok,pinterest,youtube,snapchat,whatsapp}'::text[]);
-- A habit that already holds all the entertainment apps also holds the new one (owner's wish).
update public.habits set hold_apps = array_append(hold_apps, 'snapchat')
  where hold_apps @> '{instagram,tiktok,pinterest,youtube}' and not 'snapchat' = any (hold_apps);

-- 2. Which habits are still open. The pause page may open where you are signed out, so its link carries a
-- code that is good for this one question, for an hour. The names themselves are never in the link.
create table public.gate_reasons (
  code_hash bytea primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  app text, -- empty for the question 'evening', which is about every app
  needs text not null check (needs in ('hold', 'habit', 'habits')),
  created_at timestamptz not null default now()
);
create index gate_reasons_user on public.gate_reasons (user_id);
comment on table public.gate_reasons is 'Codes that let the pause page name the open habits. Not readable by the app.';
revoke all on public.gate_reasons from anon, authenticated;
alter table public.gate_reasons enable row level security; -- and no policy: no rows for anyone

-- The end of the link, like "&why=3f...". Empty when no habit is the reason.
create function private.why_code(p_user uuid, p_app text, p_needs text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_code text := private.random_code();
begin
  if p_needs not in ('hold', 'habit', 'habits') then return ''; end if;
  delete from public.gate_reasons where user_id = p_user and created_at < now() - interval '1 hour';
  insert into public.gate_reasons (code_hash, user_id, app, needs) values (private.fingerprint(v_code), p_user, p_app, p_needs);
  return '&why=' || v_code;
end;
$$;

-- Works signed out. The habits that are open at this moment, so a habit you finish leaves the list.
-- The three reasons are the same ones as in private.gate_missing.
create function public.open_habits(p_code text)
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
      else d.required end
    order by h.name
$$;

-- As before, with Snapchat, and with that code in the link.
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
    if v_app in ('instagram', 'tiktok', 'pinterest', 'youtube', 'snapchat', 'whatsapp') then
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
      return jsonb_build_object('answer', 'redirect', 'page', v_page || '?needs=hold' || private.why_code(v_user, null, 'hold'));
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
  if v_app is null or v_app not in ('instagram', 'tiktok', 'pinterest', 'youtube', 'snapchat', 'whatsapp') then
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

  v_page := v_page || '?app=' || v_app || '&needs=' || v_missing || private.why_code(v_user, v_app, v_missing);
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

revoke execute on function private.why_code(uuid, text, text), public.open_habits(text) from public, anon, authenticated;
grant execute on function public.open_habits(text) to anon, authenticated; -- the code is the proof
