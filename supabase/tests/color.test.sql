-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(46);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', who), true) $$;
-- Moves A to a place where it is now between these hours. Somewhere on earth it always is.
create function pg_temp.clock(from_hour integer, to_hour integer) returns void language sql security definer as $$
  update public.profiles set days_filled_through = null, timezone = (select name from (
    select 'Etc/GMT' || case when i > 0 then '+' else '' end || i as name from generate_series(-14, 12) i) z
    where extract(hour from now() at time zone name) >= from_hour and extract(hour from now() at time zone name) < to_hour
    order by name limit 1) where user_id::text like '%0a' $$;
create function pg_temp.today() returns date language sql security definer as $$
  select (now() at time zone timezone)::date from public.profiles where user_id::text like '%0a' $$;
-- As if it began some days ago.
create function pg_temp.began(days_ago integer) returns void language sql security definer as $$
  update public.profiles set color_from = pg_temp.today() - days_ago where user_id::text like '%0a' $$;
create function pg_temp.answer(app text) returns text language sql as $$
  select concat_ws(' ', r->>'answer', substring(r->>'page' from 'needs=([a-z]+)'), case when r->>'page' like '%pass=%' then 'pass' end)
    from public.gate_status(current_setting('test.token'), app) r $$;
create function pg_temp.give(amount integer) returns void language sql security definer as $$
  insert into public.wallet_entries (user_id, day, kind, minutes, label)
    values ('00000000-0000-0000-0000-00000000000a', pg_temp.today(), 'earned', amount, 'Read') $$;
create function pg_temp.forget() returns void language sql security definer as $$ delete from public.color_days $$;
grant execute on function pg_temp.become(text), pg_temp.clock(integer, integer), pg_temp.today(), pg_temp.began(integer),
  pg_temp.answer(text), pg_temp.give(integer), pg_temp.forget() to authenticated;
\set s1 '''00000000-0000-0000-0000-0000000000c1'''
\set s2 '''00000000-0000-0000-0000-0000000000c2'''
\set b1 '''00000000-0000-0000-0000-0000000000b1'''

set local role anon;
select throws_ok('select day from public.color_days', '42501', null, 'signed out: cannot read colors');
select throws_ok($$ select public.save_color(now()::date, 'calm', 'x', 'Sun') $$, '42501', null, 'signed out: cannot color');
select throws_ok('select public.stop_color()', '42501', null, 'signed out: cannot stop it');
select throws_ok('select * from public.wallet_today()', '42501', null, 'signed out: no wallet');

set local role authenticated;
select pg_temp.become('a');
select set_config('test.token', (select token from public.connect_device('iPhone')), true);
select public.save_gate_app('tiktok', 'free');
select pg_temp.clock(21, 24);
select pg_temp.give(25);
select is(pg_temp.answer('tiktok'), 'allow', 'not started: nothing locks');
select results_eq('select balance, held from public.wallet_today()', 'values (25, null::integer)', 'and the wallet is open');
select throws_ok('select public.save_color(pg_temp.today(), ''calm'', ''x'', ''Sun'')', 'P0001', 'color_range', 'nor is there anything to color');

-- Before the evening
select pg_temp.clock(8, 21);
select public.start_color();
select results_eq('select started, latest, due from public.color_today()', 'select pg_temp.today(), pg_temp.today() - 1, null::date', 'it begins today, and waits for the evening');
select is(pg_temp.answer('tiktok'), 'allow', 'by day everything is as usual');
select is(pg_temp.answer('evening'), 'allow', 'asked too early: nothing happens');
select throws_ok('select public.save_color(pg_temp.today(), ''calm'', ''x'', ''Sun'')', 'P0001', 'color_early', 'today cannot be colored by day');
select public.start_session(:s1, 'leisure', 5, '', '{instagram}');
select is(pg_temp.answer('instagram'), 'allow', 'a session opens Instagram');

-- 21:00
select pg_temp.clock(21, 24);
select pg_temp.began(0);
select is((select due from public.color_today()), pg_temp.today(), 'in the evening today is missing');
select results_eq('select balance, held from public.wallet_today()', 'values (0, 20)', 'the wallet shows zero, and what comes back');
select is(pg_temp.answer('instagram'), 'redirect color', 'even with a session going');
select is(pg_temp.answer('tiktok'), 'redirect color', 'even an app that is always free');
select is(pg_temp.answer('whatsapp'), 'redirect color', 'even WhatsApp, and without Open anyway');
select is(pg_temp.answer('evening'), 'redirect color', 'the evening automation opens the page');
select is(pg_temp.answer('reminded'), 'allow', 'reminders still work');
reset role;
insert into public.gate_passes (code_hash, user_id, app, open_until)
  values ('x', '00000000-0000-0000-0000-00000000000a', 'whatsapp', now() + interval '5 minutes');
set local role authenticated;
select is(pg_temp.answer('whatsapp'), 'redirect color', 'five minutes given before do not count');
select public.end_session(:s1);
select throws_ok(format($$ select public.start_session(%L, 'leisure', 5, '', '{instagram}') $$, :s2), 'P0001', 'color_first', 'no new session');
select throws_ok('select public.stop_color()', 'P0001', 'color_first', 'stopping is not a way around it');
select public.take_break(:b1, 'vacation', pg_temp.today(), pg_temp.today());
select is(pg_temp.answer('tiktok'), 'redirect color', 'not even a vacation opens anything');
select throws_ok('select public.save_color(pg_temp.today(), ''calm'', ''  '', ''Sun'')', '23514', null, 'it needs a few words');
select throws_ok('select public.save_color(pg_temp.today(), ''calm'', ''x'')', 'P0001', 'grateful_needed', 'it needs a gratitude');
select throws_ok('select public.save_color(pg_temp.today(), ''calm'', ''x'', ''  '')', 'P0001', 'grateful_needed', 'not an empty one');
select isnt((select due from public.color_today()), null, 'so everything still waits');
select throws_ok('select public.save_color(pg_temp.today(), ''purple'', ''x'', ''Sun'')', '23514', null, 'and one of the colors');
select throws_ok('select public.save_color(pg_temp.today() + 1, ''calm'', ''x'', ''Sun'')', 'P0001', 'color_early', 'not tomorrow''s');

select public.save_color(pg_temp.today(), 'calm', '  A slow day  ', 'Sun');
select results_eq('select day, mood, note, grateful from public.color_days', $$ select pg_temp.today(), 'calm', 'A slow day', 'Sun' $$, 'colored');
select results_eq('select balance, held from public.wallet_today()', 'values (24, null::integer)', 'every minute is back, except the one the session used');
select is(pg_temp.answer('whatsapp'), 'allow', 'and everything opens');
select is(pg_temp.answer('evening'), 'allow', 'the automation leaves you alone');
select public.save_color(pg_temp.today(), 'joyful', 'A better word', 'Sun');
select is((select mood from public.color_days), 'joyful', 'it can be changed');
select throws_ok($$ update public.color_days set mood = 'sad' $$, '42501', null, 'only through the function');
select is(public.export_my_data()->'color_days'->0->>'note', 'A better word', 'the copy holds it');
select is(public.export_my_data()->'color_days'->0->>'grateful', 'Sun', 'with the gratitude');

-- The next morning, without a color last night
select public.end_break(:b1);
select pg_temp.forget();
select pg_temp.clock(0, 21);
select pg_temp.began(5);
select is((select due from public.color_today()), pg_temp.today() - 1, 'after midnight it still waits for yesterday');
select is(pg_temp.answer('tiktok'), 'redirect color', 'and everything stays locked');
select public.save_color(pg_temp.today() - 1, 'tired', 'Fell asleep', 'Sun');
select is(pg_temp.answer('tiktok'), 'allow', 'until yesterday has its color');
select public.save_color(pg_temp.today() - 4, 'sad', 'An older gap', 'Sun');
select throws_ok('select public.save_color(pg_temp.today() - 6, ''sad'', ''x'', ''Sun'')', 'P0001', 'color_range', 'nothing before it began');

-- B
select pg_temp.become('b');
select is_empty('select 1 from public.color_days', 'B sees none of A''s colors');
select is((select started from public.color_today()), null, 'and has not started');
select is((select balance from public.wallet_today()), 0, 'nor sees A''s minutes');

-- Stopping
select pg_temp.become('a');
select public.stop_color();
select is((select started from public.color_today()), null, 'it can be stopped when nothing is missing');
select is((select count(*) from public.color_days), 2::bigint, 'and every color stays');

select * from finish();
rollback;
