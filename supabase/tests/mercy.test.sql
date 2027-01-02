-- The mercy hour: from 23:00 to midnight every app opens, and no other rule changes.
begin;
select plan(34);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@example.test');
-- A moves to where it is now this hour
create function pg_temp.hour(wanted integer) returns void language sql security definer as $$
  update public.profiles set days_filled_through = null, timezone = (
    select 'Etc/GMT' || case when o > 0 then '-' else '+' end || abs(o)
      from (select (wanted - extract(hour from now() at time zone 'UTC')::integer + 36) % 24 - 12 as o) x)
    where user_id::text like '%0a' $$;
create function pg_temp.answer(app text) returns text language sql as $$
  select concat_ws(' ', r->>'answer', substring(r->>'page' from '(?:needs|session|mercy)=([a-z]+)'), r->>'remind_at')
    from public.gate_status(current_setting('test.token'), app) r $$;
create function pg_temp.pass(minutes integer) returns void language sql security definer as $$
  update public.mercy_ends set ends_at = now() - make_interval(mins => minutes) $$;
grant execute on function pg_temp.hour(integer), pg_temp.answer(text), pg_temp.pass(integer) to authenticated;

set local role anon;
select throws_ok('select public.mercy_now()', '42501', null, 'signed out: no answer');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$ select private.mercy(auth.uid()) $$, '42501', null, 'the rule itself is private');
select set_config('test.token', (select token from public.connect_device('iPhone')), true);

select pg_temp.hour(22);
select public.save_habit('Read', 'fern', 20, '{1,2,3,4,5,6,7}', 'check', true, 30, gen_random_uuid(), p_is_new => true,
  p_hold_from => '00:00', p_hold_apps => '{whatsapp}');
select is(public.mercy_now(), false, '22:00 is not yet the hour');
select is(pg_temp.answer('instagram'), 'redirect habits', 'habits come first');
select is(pg_temp.answer('whatsapp'), 'redirect hold', 'a hold too');
select public.start_color();
reset role;
update public.profiles set color_from = (now() at time zone timezone)::date where user_id::text like '%0a';
set local role authenticated;
select is(pg_temp.answer('instagram'), 'redirect color', 'and the color');

select pg_temp.hour(23);
-- Between 11:00 and 12:00 UTC this move changes the date, so begin the colors on the new one
reset role;
update public.profiles set color_from = (now() at time zone timezone)::date where user_id::text like '%0a';
set local role authenticated;
select is(public.mercy_now(), true, '23:00');
select alike(pg_temp.answer(app), 'allow%', app || ' opens') from unnest('{instagram,tiktok,pinterest,youtube,whatsapp}'::text[]) app;
select is(pg_temp.answer('evening'), 'allow', 'the evening reminder stays quiet');
select throws_ok($$ select public.start_session(gen_random_uuid(), 'leisure', 5, '', '{instagram}') $$, 'P0001', 'color_first',
  'the wallet keeps its rules');

select pg_temp.hour(0);
select is(public.mercy_now(), false, 'midnight ends it');
-- The date can differ after moving, so only look at whether something waits
select alike(pg_temp.answer('instagram'), 'redirect%', 'and the app waits again');
select is(pg_temp.answer('whatsapp') like 'redirect%', true, 'WhatsApp too');

-- The reminder for midnight
select throws_ok('select * from public.mercy_ends', '42501', null, 'the app cannot read it');
reset role;
update public.profiles set color_from = null where user_id::text like '%0a';
set local role authenticated;
select pg_temp.hour(23);
select is((select public.gate_status(current_setting('test.token'), 'youtube')->>'remind_at'),
  (select to_char(((now() at time zone timezone)::date + 1)::timestamp at time zone timezone at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    from public.profiles), 'a reminder for midnight');
select alike(pg_temp.answer('instagram'), 'allow 2%', 'offered until the shortcut confirms');
select is(pg_temp.answer('reminded'), 'allow', 'it confirms');
select is(pg_temp.answer('youtube'), 'allow', 'so only one is added');
select is(pg_temp.answer('session'), 'allow', 'another reminder before midnight does nothing');
select pg_temp.hour(0);
select pg_temp.pass(0);
select is(pg_temp.answer('session'), 'redirect over', 'at midnight the pause page opens');
select is(pg_temp.answer('session'), 'allow', 'once');

select pg_temp.hour(23);
select alike(pg_temp.answer('youtube'), 'allow 2%', 'the next night has its own');
select is(pg_temp.answer('session'), 'allow', 'without a confirmation');
select pg_temp.pass(0);
select is(pg_temp.answer('session'), 'allow', 'nothing opens');
select alike(pg_temp.answer('youtube'), 'allow 2%', 'again');
select pg_temp.answer('reminded');
select pg_temp.hour(0);
select pg_temp.pass(16);
select is(pg_temp.answer('session'), 'allow', 'nor much too late');
select pg_temp.pass(0);
select public.take_break('00000000-0000-0000-0000-0000000000d1', 'vacation', d, d) from public.ensure_today() d;
select is(pg_temp.answer('session'), 'allow', 'nor on a vacation, when the app may stay open');

-- A session that ends in the mercy hour
select pg_temp.hour(23);
reset role;
insert into public.wallet_sessions (id, user_id, kind, purpose, apps, day, planned_minutes, used_minutes, started_at, ends_at, reminded_at)
  select gen_random_uuid(), user_id, 'leisure', '', '{tiktok}', (now() at time zone timezone)::date, 10, 10,
    now() - interval '10 minutes', now(), now() - interval '9 minutes' from public.profiles where user_id::text like '%0a';
delete from public.mercy_ends;
set local role authenticated;
select alike(pg_temp.answer('session'), 'allow 2%', 'you may stay, and midnight is remembered');
select is(pg_temp.answer('reminded'), 'allow', 'confirmed');
select is(pg_temp.answer('session'), 'allow', 'and not added twice');
select * from finish();
rollback;
