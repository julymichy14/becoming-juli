-- Church time: every app waits until 18:00, and WhatsApp opens for 5 minutes with 10 minutes in between.
begin;
select plan(43);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'), ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
-- A lives where it is now between 12:00 and 13:00
create function pg_temp.zone(wanted integer) returns text language sql as $$
  select 'Etc/GMT' || case when o > 0 then '-' else '+' end || abs(o)
    from (select (wanted - extract(hour from now() at time zone 'UTC')::integer + 36) % 24 - 12 as o) x $$;
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', who), true) $$;
create function pg_temp.ask(app text) returns jsonb language sql as $$
  select public.gate_status(current_setting('test.token'), app) $$;
create function pg_temp.answer(app text) returns text language sql as $$
  select concat_ws(' ', r->>'answer', substring(r->>'page' from 'needs=([a-z]+)'),
    case when r->>'page' like '%&pass=%' then 'pass' end, case when r->>'page' like '%&again=%' then 'again' end)
    from pg_temp.ask(app) r $$;
create function pg_temp.code() returns text language sql as $$ select substring(pg_temp.ask('whatsapp')->>'page' from 'pass=(.*)$') $$;
-- Time passes, for the church time and the 5 minutes
create function pg_temp.pass(minutes integer) returns void language sql security definer as $$
  update public.church_locks set started_at = started_at - make_interval(mins => minutes);
  update public.gate_passes set created_at = created_at - make_interval(mins => minutes),
    open_until = open_until - make_interval(mins => minutes) $$;
grant execute on function pg_temp.become(text), pg_temp.ask(text), pg_temp.answer(text), pg_temp.code(), pg_temp.pass(integer)
  to authenticated, anon;
update public.profiles set timezone = pg_temp.zone(12) where user_id::text like '00000000-0000-0000-0000-00000000000_';
insert into public.wallet_entries (user_id, day, kind, minutes, label)
  select user_id, (now() at time zone timezone)::date, 'earned', 40, 'x' from public.profiles;

set local role anon;
select throws_ok('select * from public.church_locks', '42501', null, 'signed out: cannot read it');
select throws_ok('select public.start_church()', '42501', null, 'signed out: cannot start it');
select throws_ok('select public.undo_church()', '42501', null, 'signed out: cannot undo it');

set local role authenticated;
select pg_temp.become('a');
select set_config('test.token', (select token from public.connect_device('iPhone')), true);
select public.save_gate_app('whatsapp', 'free');
select results_eq('select until, late from public.church_now()', $$ values (null::timestamptz, false) $$, 'nothing is going');
select is(pg_temp.answer('whatsapp'), 'allow', 'WhatsApp is free');

-- It starts during a session
select public.start_session('00000000-0000-0000-0000-0000000000c1', 'leisure', 20, '', '{instagram}');
select is(pg_temp.answer('instagram'), 'allow', 'a session is going');
select lives_ok('select public.start_church()', 'A starts church time');
select is((select balance from public.wallet_today()), 39, 'the whole minutes of the session are back');
select is((select to_char(c.until at time zone p.timezone, 'HH24:MI') from public.church_now() c, public.profiles p), '18:00', 'until 18:00');
select is(pg_temp.answer(app), 'redirect church', app || ' waits') from unnest('{instagram,tiktok,pinterest,youtube}'::text[]) app;
select is(pg_temp.answer('whatsapp'), 'redirect church pass', 'WhatsApp waits too, with a way in');
select throws_ok($$ select public.start_session('00000000-0000-0000-0000-0000000000c2', 'leisure', 5, '', '{instagram}') $$,
  'P0001', 'church_time', 'no session starts');
select public.take_break('00000000-0000-0000-0000-0000000000d1', 'vacation', d, d) from public.ensure_today() d;
select is(pg_temp.answer('instagram'), 'redirect church', 'it also goes on during a vacation');

-- Five minutes of WhatsApp
select set_config('test.first', pg_temp.code(), true), set_config('test.second', pg_temp.code(), true);
set local role anon; -- the pause page may be signed out
select is(public.open_anyway(current_setting('test.first')), true, 'WhatsApp opens');
select is(pg_temp.answer('whatsapp'), 'allow', 'and the shortcut knows');
select is(pg_temp.answer('instagram'), 'redirect church', 'the others stay closed');
select isnt(pg_temp.ask('whatsapp')->>'remind_at', null, 'a reminder is asked for');
select is(pg_temp.answer('session'), 'allow', 'nothing is over yet');
select pg_temp.ask('reminded');
select is(pg_temp.ask('whatsapp')->>'remind_at', null, 'only one reminder');
select is(public.open_anyway(current_setting('test.second')), false, 'a second page does not add minutes');
select pg_temp.pass(5);
select is(pg_temp.answer('session'), 'redirect church again', 'after 5 minutes the reminder opens the pause page');
select is(pg_temp.answer('session'), 'allow', 'once');
select is(pg_temp.answer('whatsapp'), 'redirect church again', 'WhatsApp waits again and says from when');
select matches(pg_temp.ask('whatsapp')->>'page', '&again=1[23]:[0-9]{2}$', 'in the time of the owner');
select is(public.open_anyway(current_setting('test.second')), false, 'an older page cannot skip the wait');
select pg_temp.pass(9);
select is(pg_temp.answer('whatsapp'), 'redirect church again', 'still waiting after 9 minutes');
select pg_temp.pass(1);
select is(pg_temp.answer('whatsapp'), 'redirect church pass', 'after 10 minutes it can be opened again');
select is(public.open_anyway(pg_temp.code()), true, 'and it opens');

-- It is firm, and ends by itself
set local role authenticated;
select throws_ok('select public.undo_church()', 'P0001', 'church_firm', 'it cannot be undone later');
select throws_ok('delete from public.church_locks', '42501', null, 'nor around the function');
select pg_temp.become('b');
select is_empty('select * from public.church_locks', 'B does not see it');
select is((select until from public.church_now()), null, 'and has none');
select lives_ok('select public.undo_church()', 'undoing nothing is harmless');
select pg_temp.become('a');
select isnt((select until from public.church_now()), null, 'B did not change that of A');
reset role;
update public.church_locks set ends_at = now();
set local role authenticated;
select is(pg_temp.answer('instagram'), 'allow', 'at 18:00 the usual rules are back: a vacation');
select is((select until from public.church_now()), null, 'and the screen knows');

-- Undo, and the evening
select public.start_church();
select public.start_church();
select lives_ok('select public.undo_church()', 'a tap by mistake can be undone');
select is(pg_temp.answer('whatsapp'), 'allow', 'and everything is as before');
reset role;
update public.profiles set timezone = pg_temp.zone(19), days_filled_through = null where user_id::text like '00000000-0000-0000-0000-00000000000_';
set local role authenticated;
select is((select late from public.church_now()), true, 'it is past 18:00');
select throws_ok('select public.start_church()', 'P0001', 'church_late', 'so it cannot start');

select * from finish();
rollback;
