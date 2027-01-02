-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(69);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', who), true) $$;
-- Moves A to a place where it is now between these hours. Somewhere on earth it always is.
create function pg_temp.clock(from_hour integer, to_hour integer) returns void language sql security definer as $$
  delete from public.habit_days where user_id::text like '%0a' and completed_at is null;
  update public.profiles set days_filled_through = null, timezone = (select name from (
    select 'Etc/GMT' || case when i > 0 then '+' else '' end || i as name from generate_series(-14, 12) i) z
    where extract(hour from now() at time zone name) >= from_hour and extract(hour from now() at time zone name) < to_hour
    order by name limit 1) where user_id::text like '%0a' $$;
create function pg_temp.today() returns date language sql security definer as $$
  select (now() at time zone timezone)::date from public.profiles where user_id::text like '%0a' $$;
create function pg_temp.answer(app text) returns text language sql as $$
  select concat_ws(' ', r->>'answer', substring(r->>'page' from 'needs=([a-z]+)'), case when r->>'page' like '%pass=%' then 'pass' end)
    from public.gate_status(current_setting('test.token'), app) r $$;
create function pg_temp.add(id uuid, habit text, how text, needed boolean, hold_from time default null, apps text[] default '{}',
  habits uuid[] default '{}', minutes boolean default false, breaks boolean default false, is_new boolean default true)
returns uuid language sql as $$
  select public.save_habit(habit, 'fern', 10, '{1,2,3,4,5,6,7}', how, needed, 10, id, p_is_new => is_new, p_hold_from => hold_from,
    p_hold_apps => apps, p_hold_habits => habits, p_hold_minutes => minutes, p_hold_on_breaks => breaks) $$;
create function pg_temp.earlier() returns void language sql security definer as $$
  update public.wallet_sessions set day = day - 1 $$;
grant execute on function pg_temp.become(text), pg_temp.clock(integer, integer), pg_temp.today(), pg_temp.answer(text),
  pg_temp.add(uuid, text, text, boolean, time, text[], uuid[], boolean, boolean, boolean), pg_temp.earlier() to authenticated;
\set god '''00000000-0000-0000-0000-000000000001'''
\set plan '''00000000-0000-0000-0000-000000000002'''
\set walk '''00000000-0000-0000-0000-000000000003'''
\set look '''00000000-0000-0000-0000-000000000004'''
\set p1 '''00000000-0000-0000-0000-0000000000d1'''
\set p2 '''00000000-0000-0000-0000-0000000000d2'''
\set v1 '''00000000-0000-0000-0000-0000000000e1'''
\set v2 '''00000000-0000-0000-0000-0000000000e2'''
\set s1 '''00000000-0000-0000-0000-0000000000c1'''
\set s2 '''00000000-0000-0000-0000-0000000000c2'''
\set b1 '''00000000-0000-0000-0000-0000000000b1'''

set local role anon;
select throws_ok('select words from public.priorities', '42501', null, 'signed out: no priorities');
select throws_ok('select body from public.day_notes', '42501', null, 'signed out: no notes');
select throws_ok('select * from public.holds_now()', '42501', null, 'signed out: no holds');
select throws_ok('select * from public.count_priorities()', '42501', null, 'signed out: not even how many');

-- Morning: Time with God is free, and the brief holds two apps and the walk
set local role authenticated;
select pg_temp.become('a');
select pg_temp.clock(8, 21);
select set_config('test.token', (select token from public.connect_device('iPhone')), true);
select public.save_gate_app('tiktok', 'free');
select public.save_gate_app('whatsapp', 'free');
select public.save_gate_app('instagram', 'strict');
select pg_temp.add(:god, 'Time with God', 'check', true);
select pg_temp.add(:walk, 'Walk', 'check', false);
select pg_temp.add(:plan, 'Morning Brief', 'plan', true, '00:00', '{instagram,tiktok}', array[:walk]::uuid[]);
select results_eq('select name, apps, habits, minutes from public.holds_now()',
  $$ values ('Morning Brief', '{instagram,tiktok}'::text[], '{00000000-0000-0000-0000-000000000003}'::uuid[], false) $$, 'the brief holds');
select is(pg_temp.answer('tiktok'), 'redirect hold', 'an app it names waits, even one that is always free');
select is(pg_temp.answer('instagram'), 'redirect hold', 'and a strict one');
select is(pg_temp.answer('whatsapp'), 'allow', 'an app it does not name does not wait');
select is(pg_temp.answer('evening'), 'redirect hold', 'an automation can open the pause page');
select throws_ok(format('select public.complete_habit(%L, pg_temp.today())', :walk), 'P0001', 'habit_waits', 'the walk waits');
select lives_ok(format('select public.complete_habit(%L, pg_temp.today())', :god), 'Time with God never waits');
select throws_ok(format('select public.complete_habit(%L, pg_temp.today())', :plan), 'P0001', 'plan_needed', 'a plan needs a priority');
select results_eq('select open, total from public.count_priorities()', 'values (0, 0)', 'nothing is planned');

select public.add_priority(:p1, pg_temp.today(), '  Edit the reel ');
select public.add_priority(:p1, pg_temp.today(), 'Edit the reel');
select public.add_priority(:p2, pg_temp.today(), 'Study');
select results_eq('select words from public.priorities order by created_at', $$ values ('Edit the reel'), ('Study') $$, 'two priorities, and sending one twice adds nothing');
select throws_ok(format('select public.add_priority(%L, pg_temp.today() + 2, ''x'')', :v1), 'P0001', 'new_day', 'not for later days');
select throws_ok(format('select public.add_priority(%L, pg_temp.today() - 1, ''x'')', :v1), 'P0001', 'new_day', 'nor for the past');
select throws_ok(format('select public.add_priority(%L, pg_temp.today(), ''  '')', :v1), '23514', null, 'nor without words');
select lives_ok(format('select public.complete_habit(%L, pg_temp.today())', :plan), 'the brief is done');
select is_empty('select 1 from public.holds_now()', 'and holds nothing');
select is(pg_temp.answer('tiktok'), 'allow', 'TikTok opens');
select is(pg_temp.answer('instagram'), 'redirect session', 'Instagram follows its own rule again');
select lives_ok(format('select public.complete_habit(%L, pg_temp.today())', :walk), 'the walk can be done');
select public.undo_completion(:plan, pg_temp.today());
select is(pg_temp.answer('tiktok'), 'redirect hold', 'undo the brief, and it holds again');
select public.complete_habit(:plan, pg_temp.today());

-- Checking off
select public.check_priority(:p1, true);
select results_eq('select open, total from public.count_priorities()', 'values (1, 2)', 'one of two is open');
select public.check_priority(:p1, false);
select results_eq('select open, total from public.count_priorities()', 'values (2, 2)', 'and open again');
select public.check_priority(:p1, true);

-- No circles
select throws_ok(format('select pg_temp.add(%L, ''Walk'', ''check'', false, ''00:00'', ''{}'', array[%L]::uuid[], is_new => false)', :walk, :plan),
  'P0001', 'hold_circle', 'two habits cannot wait for each other');
select throws_ok(format('select pg_temp.add(%L, ''Walk'', ''check'', false, ''00:00'', ''{}'', array[%L]::uuid[], is_new => false)', :walk, :walk),
  'P0001', 'hold_circle', 'nor one for itself');
select throws_ok(format('select pg_temp.add(%L, ''Walk'', ''check'', false, ''00:00'', ''{facebook}'', is_new => false)', :walk), '23514', null, 'only apps we know');

-- Evening: holds everything from 21:30, and the minutes
select pg_temp.add(:look, 'Evening Debrief', 'review', true, '21:30', '{instagram,tiktok,whatsapp}', minutes => true);
select is_empty('select 1 from public.holds_now()', 'before its time it holds nothing');
select is(pg_temp.answer('whatsapp'), 'allow', 'WhatsApp opens by day');
select results_eq('select balance, held, held_by from public.wallet_today()', $$ values (30, null::integer, null::text) $$, 'the wallet is open');
-- It is required too, and still asks for nothing before its time
select is((select required_left from public.wallet_today()), 0, 'required, but not yet');
select is(pg_temp.answer('instagram'), 'redirect session', 'so Instagram needs only a session');
select throws_ok(format('select public.start_session(%L, ''leisure'', 5)', :s1), 'P0001', 'app_needed', 'and a session asks only for an app');
-- From its time on it is asked for, also by an app and by minutes it does not hold
select pg_temp.add(:look, 'Evening Debrief', 'review', true, '08:00', '{whatsapp}', is_new => false);
select is((select required_left from public.wallet_today()), 1, 'its time has come: one to go');
select is(pg_temp.answer('instagram'), 'redirect habits', 'Instagram waits for it');
select set_config('test.why', substring(public.gate_status(current_setting('test.token'), 'instagram')->>'page' from 'why=([0-9a-f]+)'), true);
select is((select string_agg(name, ', ') from public.open_habits(current_setting('test.why'))),
  'Evening Debrief', 'and the pause page names it');
select throws_ok(format('select public.start_session(%L, ''leisure'', 5, '''', ''{instagram}'')', :s1), 'P0001', 'habits_first', 'no session before it');
-- Without a time it is asked for all day
select pg_temp.add(:look, 'Evening Debrief', 'review', true, is_new => false);
select is((select required_left from public.wallet_today()), 1, 'required without a time: from the morning on');
select is_empty('select 1 from public.holds_now()', 'although it holds nothing by itself');
select pg_temp.add(:look, 'Evening Debrief', 'review', false, '21:30', '{instagram,tiktok,whatsapp}', minutes => true, is_new => false);
select public.start_session(:s1, 'leisure', 5, '', '{instagram}');
select is(pg_temp.answer('instagram'), 'allow', 'a session opens Instagram');
-- Its time has come
select pg_temp.add(:look, 'Evening Debrief', 'review', false, '08:00', '{instagram,tiktok,whatsapp}', minutes => true, is_new => false);
select is(pg_temp.answer('instagram'), 'redirect hold', 'then it stops a session too');
select is(pg_temp.answer('whatsapp'), 'redirect hold', 'and WhatsApp, without "Open anyway"');
select results_eq('select balance, held, held_by from public.wallet_today()', $$ values (0, 25, 'Evening Debrief') $$, 'the minutes wait');
select pg_temp.earlier();
select is(pg_temp.answer('instagram'), 'allow', 'a session from before midnight goes on');
select public.end_session(:s1);
select throws_ok(format('select public.start_session(%L, ''leisure'', 5, '''', ''{pinterest}'')', :s2), 'P0001', 'hold_first', 'no new session while the minutes wait');
select throws_ok(format('select public.complete_habit(%L, pg_temp.today())', :look), 'P0001', 'reflection_needed', 'looking back needs words');

-- What is open moves to tomorrow
select public.move_priorities(array[:p1, :p2]::uuid[], pg_temp.today());
select public.move_priorities(array[:p1, :p2]::uuid[], pg_temp.today());
select results_eq('select words from public.priorities where day = pg_temp.today() + 1', $$ values ('Study') $$, 'only what is open moves, and only once');
select is((select count(*) from public.priorities where day = pg_temp.today()), 2::bigint, 'today keeps both');
select throws_ok('select public.move_priorities(''{}'', pg_temp.today() - 1)', 'P0001', 'new_day', 'not from an old screen');
select lives_ok(format('select public.complete_habit(%L, pg_temp.today(), ''A good day'')', :look), 'the debrief is done');
select results_eq('select held from public.wallet_today()', 'values (null::integer)', 'and the minutes are back');
select public.remove_priority(:p2);
select is((select count(*) from public.priorities where day = pg_temp.today()), 1::bigint, 'a priority can be removed');

-- Breaks
select public.undo_completion(:look, pg_temp.today());
select public.take_break(:b1, 'vacation', pg_temp.today(), pg_temp.today());
select is(pg_temp.answer('whatsapp'), 'allow', 'on vacation it rests');
select pg_temp.add(:look, 'Evening Debrief', 'review', false, '08:00', '{whatsapp}', breaks => true, is_new => false);
select is(pg_temp.answer('whatsapp'), 'redirect hold', 'unless it should not');
select public.set_habit_status(:look, 'paused');
select is(pg_temp.answer('whatsapp'), 'allow', 'a paused habit holds nothing');

-- Notes
select public.save_note(pg_temp.today(), 'Filmed', :v1, '{}');
select public.save_note(pg_temp.today(), 'Filmed two reels', :v2, array[:v1]::uuid[]);
select results_eq('select body, version from public.day_notes', format('values (''Filmed two reels'', %L::uuid)', :v2), 'the sheet is saved');
select throws_ok(format('select public.save_note(pg_temp.today(), ''Old'', gen_random_uuid(), array[%L]::uuid[])', :v1), 'P0001', 'note_changed', 'an old screen does not overwrite it');
select throws_ok('select public.save_note(pg_temp.today() + 1, ''x'', gen_random_uuid(), ''{}'')', 'P0001', 'new_day', 'no notes for the future');
select throws_ok('insert into public.priorities (words) values (''x'')', '42501', null, 'only through functions');
select throws_ok('update public.day_notes set body = ''x''', '42501', null, 'notes too');
select ok(public.export_my_data() ? 'priorities' and public.export_my_data() ? 'day_notes', 'both are in the copy of your data');

-- B
select pg_temp.become('b');
select is_empty('select 1 from public.priorities', 'B sees no priorities of A');
select is_empty('select 1 from public.day_notes', 'nor notes');
select is_empty('select 1 from public.holds_now()', 'nor holds');
select public.check_priority(:p1, false);
select public.remove_priority(:p1);
select public.save_note(public.ensure_today(), 'Mine', gen_random_uuid(), '{}');
select pg_temp.add('00000000-0000-0000-0000-000000000009', 'B habit', 'check', true, '00:00', '{instagram}', array[:god]::uuid[]);
select results_eq('select hold_habits from public.habits', $$ values ('{}'::uuid[]) $$, 'B cannot hold a habit of A');
select pg_temp.become('a');
select results_eq(format('select done_at is not null from public.priorities where id = %L', :p1), 'values (true)', 'and B changed nothing of A');
select results_eq('select body from public.day_notes', $$ values ('Filmed two reels') $$, 'the notes of A are as they were');
select is(pg_temp.answer('pinterest'), 'allow', 'nor what opens for A');
select * from finish();
rollback;
