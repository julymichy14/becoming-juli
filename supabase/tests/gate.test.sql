-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(81);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
-- In the mercy hour every app opens, so then A and B live one hour behind, where it is the same date.
update public.profiles set timezone = case when extract(hour from now() at time zone 'UTC') = 23 then 'Etc/GMT+1' else 'UTC' end
  where user_id::text like '00000000-0000-0000-0000-00000000000_';
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', who), true) $$;
create function pg_temp.save(habit uuid, called text, needed boolean, days smallint[] default '{1,2,3,4,5,6,7}')
returns uuid language sql as $$
  select public.save_habit(called, 'fern', 20, days, 'check', needed, 30, habit, p_is_new => true) $$;
create function pg_temp.finish(habit uuid) returns void language sql as $$
  select public.complete_habit(habit, (now() at time zone 'UTC')::date) $$;
-- The token is remembered here, as the shortcut would.
create function pg_temp.ask(app text) returns jsonb language sql as $$
  select public.gate_status(current_setting('test.token'), app) $$;
create function pg_temp.answer(app text) returns text language sql as $$
  select concat_ws(' ', r->>'answer', substring(r->>'page' from 'needs=([a-z]+)')) from pg_temp.ask(app) r $$;
create function pg_temp.pass(seconds integer) returns void language sql security definer as $$
  update public.wallet_sessions set started_at = started_at - make_interval(secs => seconds),
    ends_at = ends_at - make_interval(secs => seconds) where user_id::text like '%0a';
  update public.gate_passes set created_at = created_at - make_interval(secs => seconds),
    open_until = open_until - make_interval(secs => seconds) where user_id::text like '%0a' $$;
grant execute on function pg_temp.become(text), pg_temp.save(uuid, text, boolean, smallint[]), pg_temp.finish(uuid),
  pg_temp.ask(text), pg_temp.answer(text), pg_temp.pass(integer) to authenticated, anon;

\set walk '''00000000-0000-0000-0000-0000000000a1'''
\set devotional '''00000000-0000-0000-0000-0000000000a2'''
\set read '''00000000-0000-0000-0000-0000000000a3'''
\set s1 '''00000000-0000-0000-0000-0000000000c1'''
\set s2 '''00000000-0000-0000-0000-0000000000c2'''
\set s3 '''00000000-0000-0000-0000-0000000000c3'''

set local role anon;
select throws_ok('select app from public.gate_apps', '42501', null, 'signed out: cannot read rules');
select throws_ok('select id from public.gate_devices', '42501', null, 'signed out: cannot read devices');
select throws_ok($$ select public.connect_device('x') $$, '42501', null, 'signed out: cannot connect');
select is(public.gate_status('wrong', 'instagram'), '{"answer": "allow", "problem": "unknown token"}', 'an unknown token locks nobody out');
select is(public.open_anyway('wrong'), false, 'an unknown code opens nothing');

set local role authenticated;
select pg_temp.become('a');
select set_config('test.token', (select token from public.connect_device(' iPhone ')), true);
select matches(current_setting('test.token'), '^[0-9a-f]{64}$', 'a long random token');
select results_eq('select name, last_used_at from public.gate_devices', $$ values ('iPhone', null::timestamptz) $$, 'the device is listed');
select throws_ok('select token_hash from public.gate_devices', '42501', null, 'not even its fingerprint can be read');
select throws_ok('select code_hash from public.gate_passes', '42501', null, 'nor any pass');
select throws_ok('select code_hash from public.gate_reasons', '42501', null, 'nor any reason');
select throws_ok($$ insert into public.gate_apps values (auth.uid(), 'instagram', 'free') $$, '42501', null, 'rules change only through the function');

-- Strict, without any setup
select is(pg_temp.answer('instagram'), 'redirect session', 'no required habits: a session is needed');
select pg_temp.save(:walk, 'Walk', true);
select pg_temp.save(:devotional, 'Devotional', true);
set local role anon;
select is(pg_temp.answer('instagram'), 'redirect habits', 'strict: habits first');
select matches(pg_temp.ask('instagram')->>'page', '^https://julymichy14\.github\.io/becoming-juli/#/gate\?app=instagram&needs=habits&why=[0-9a-f]{64}$', 'the page to open');
select is(pg_temp.answer(' Instagram '), 'redirect habits', 'spelling does not matter');
select is(pg_temp.ask('chess'), '{"answer": "allow", "problem": "unknown app"}', 'an app we do not know opens');
set local role authenticated;
select isnt((select last_used_at from public.gate_devices), null, 'the device shows that it asked');

-- WhatsApp: one chosen habit
select throws_ok($$ select public.save_gate_app('whatsapp', 'specific_habits') $$, 'P0001', 'habit_needed', 'a habit must be chosen');
select throws_ok($$ select public.save_gate_app('chess', 'free') $$, '23514', null, 'only known apps');
select throws_ok($$ select public.save_gate_app('tiktok', 'never') $$, '23514', null, 'only known rules');
select public.save_gate_app('whatsapp', 'specific_habits', array[:devotional]::uuid[]);
select is(pg_temp.answer('whatsapp'), 'redirect habit', 'WhatsApp waits for its habit');

-- Open anyway
select set_config('test.code', substring(pg_temp.ask('whatsapp')->>'page' from 'pass=([0-9a-f]+)'), true);
select unalike(pg_temp.ask('instagram')->>'page', '%pass=%', 'only WhatsApp gets a pass');
set local role anon;
select is(public.open_anyway(current_setting('test.code')), true, 'the button works signed out');
select is(public.open_anyway(current_setting('test.code')), false, 'once');
select is(pg_temp.answer('whatsapp'), 'allow', 'WhatsApp is open');
select is(pg_temp.answer('instagram'), 'redirect habits', 'and nothing else');
select pg_temp.pass(301);
select is(pg_temp.answer('whatsapp'), 'redirect habit', 'for five minutes');
select set_config('test.code', substring(pg_temp.ask('whatsapp')->>'page' from 'pass=([0-9a-f]+)'), true);
select pg_temp.pass(601);
select is(public.open_anyway(current_setting('test.code')), false, 'an old page cannot open it later');
set local role authenticated;

select pg_temp.finish(:devotional);
select is(pg_temp.answer('whatsapp'), 'allow', 'its habit is done: WhatsApp opens, without minutes');
select is(pg_temp.answer('instagram'), 'redirect habits', 'Instagram still waits for the others');

-- The other rules
select public.save_gate_app('youtube', 'free');
select is(pg_temp.answer('youtube'), 'allow', 'free: always');
select public.save_gate_app('youtube', 'habit_first');
select is(pg_temp.answer('youtube'), 'redirect habits', 'habit first: waits');
select public.save_gate_app('pinterest', 'earn_your_time');
select is(pg_temp.answer('pinterest'), 'redirect session', 'earn your time: needs a session, whatever the habits');
select pg_temp.finish(:walk);
select is(pg_temp.answer('youtube'), 'allow', 'habit first: opens without a session');
select is(pg_temp.answer('instagram'), 'redirect session', 'strict: now only a session is missing');

-- A session
select public.start_session(:s1, 'leisure', 10, '', '{instagram}');
select is(pg_temp.answer('tiktok'), 'redirect choice', 'an app you did not choose stays waiting');
select is(pg_temp.ask('youtube') ? 'remind_at', false, 'an app that needs no session asks for no reminder');
select is(pg_temp.ask('session'), '{"answer": "allow"}', 'nothing happens while it is going');
select set_config('test.first', pg_temp.ask('instagram')::text, true);
select is(current_setting('test.first')::jsonb->>'answer', 'allow', 'strict: opens');
select ok((current_setting('test.first')::jsonb->>'remind_at')::timestamptz - (select ends_at from public.wallet_sessions)
  between interval '0' and interval '1 minute', 'with a reminder at the end or just after, never before');
select is(pg_temp.ask('instagram') ? 'remind_at', true, 'offered again until the shortcut confirms');
reset role;
select is((select reminded_at from public.wallet_sessions where id = :s1), null, 'an answer alone does not replace the message');
set local role authenticated;
select is(pg_temp.ask('reminded'), '{"answer": "allow"}', 'the shortcut confirms its reminder');
select is(pg_temp.ask('instagram'), '{"answer": "allow"}', 'and no second one is offered');
-- As after midnight: new required habits are waiting while the session still runs
select public.undo_completion(:walk, (now() at time zone 'UTC')::date);
select is(pg_temp.answer('instagram'), 'allow', 'a running session is enough, whatever the new day asks');
select pg_temp.finish(:walk);
select pg_temp.pass(601);
select is(pg_temp.ask('session')->>'page', 'https://julymichy14.github.io/becoming-juli/#/gate?session=over', 'over: the pause page opens');
select is(pg_temp.ask('session'), '{"answer": "allow"}', 'once: a leftover reminder cannot open it again');
select is(pg_temp.answer('instagram'), 'redirect session', 'and Instagram waits again');
reset role;
select is_empty($$ select 1 from private.ended_sessions() where user_id::text like '%0a' $$, 'the reminder replaces the message');
set local role authenticated;
select pg_temp.pass(900);
select is(pg_temp.ask('session'), '{"answer": "allow"}', 'a reminder that comes much too late does nothing');

-- Ended early: its reminder is left over
select public.start_session(:s2, 'leisure', 10, '', '{instagram}');
select pg_temp.ask('reminded');
select public.end_session(:s2);
select pg_temp.pass(1);
select is(pg_temp.ask('session'), '{"answer": "allow"}', 'a leftover reminder does nothing');

-- Creator Mode
select public.start_session(:s3, 'creator', 5, 'A reel', '{instagram}');
select is(pg_temp.answer('instagram'), 'allow', 'creating: the app you need opens');
select is(pg_temp.answer('tiktok'), 'redirect choice', 'the others do not');
select pg_temp.pass(301);
select is(pg_temp.ask('session'), '{"answer": "allow"}', 'a session without a reminder leaves it to the message');
reset role;
select is((select count(*)::int from private.ended_sessions() where id = :s3), 1, 'which does come');
set local role authenticated;
select pg_temp.save(:read, 'Read', false);
select public.save_gate_app('whatsapp', 'specific_habits', array[:read]::uuid[]);
select is(pg_temp.answer('whatsapp'), 'redirect habit', 'WhatsApp waits for another habit');
reset role;
update public.wallet_sessions set ends_at = now() + interval '5 minutes', apps = '{whatsapp}' where id = :s3;
set local role authenticated;
select is(pg_temp.answer('whatsapp'), 'allow', 'creating opens a chosen app whatever its rule');
reset role;
update public.wallet_sessions set ends_at = now() where id = :s3;
set local role authenticated;

-- A chosen habit that is not planned today, or is put away
select public.save_gate_app('whatsapp', 'specific_habits', array[:walk]::uuid[]);
select public.undo_completion(:walk, (now() at time zone 'UTC')::date);
select is(pg_temp.answer('whatsapp'), 'redirect habit', 'its new habit is not done');
select public.set_habit_status(:walk, 'paused');
select is(pg_temp.answer('whatsapp'), 'allow', 'a paused habit holds nothing back');

-- B
select pg_temp.become('b');
select is_empty('select 1 from public.gate_apps', 'B sees none of A''s rules');
select is_empty('select 1 from public.gate_app_habits', 'B sees none of A''s choices');
select is_empty('select 1 from public.gate_devices', 'B sees none of A''s devices');
select throws_ok(format($$ select public.save_gate_app('whatsapp', 'specific_habits', array[%L]::uuid[]) $$, :walk), 'P0001', 'habit_needed', 'B cannot choose A''s habit');
reset role;
select set_config('test.device', (select id::text from public.gate_devices where user_id::text like '%0a'), true);
set local role authenticated;
select public.disconnect_device(current_setting('test.device')::uuid);
select is(pg_temp.ask('instagram') ? 'problem', false, 'B cannot disconnect A''s device');
select pg_temp.become('a');
select public.disconnect_device(current_setting('test.device')::uuid);
select is(pg_temp.ask('instagram')->>'problem', 'unknown token', 'A can, and the token stops working');
select public.connect_device('n' || n) from generate_series(1, 10) n;
select throws_ok($$ select public.connect_device('one more') $$, 'P0001', 'too_many_devices', 'ten devices at most');

-- Which habits are still open. Every habit of A is put away first, so only these count.
select public.set_habit_status(id, 'archived') from public.habits where status <> 'archived';
select pg_temp.become('a');
select set_config('test.token', (select token from public.connect_device('iPhone') limit 1), true)
  from (select public.disconnect_device((select id from public.gate_devices limit 1))) as room;
create function pg_temp.why(app text) returns text language sql as $$
  select substring(pg_temp.ask(app)->>'page' from 'why=([0-9a-f]+)') $$;
create function pg_temp.open(code text) returns text language sql as $$
  select string_agg(name, ', ') from public.open_habits(code) $$;
grant execute on function pg_temp.why(text), pg_temp.open(text) to anon, authenticated;
select pg_temp.save('00000000-0000-0000-0000-0000000000d1', 'Pray', true);
select pg_temp.save('00000000-0000-0000-0000-0000000000d2', 'Stretch', true);
select pg_temp.save('00000000-0000-0000-0000-0000000000d3', 'Draw', false);
select set_config('test.why', pg_temp.why('snapchat'), true);
select is(pg_temp.answer('snapchat'), 'redirect habits', 'Snapchat waits like the other apps');
set local role anon;
select is(pg_temp.open(current_setting('test.why')), 'Pray, Stretch', 'signed out: the code names the required habits');
select is(pg_temp.open('wrong'), null, 'an unknown code names nothing');
select is(pg_temp.open(null), null, 'and no code neither');
select is(public.open_anyway(current_setting('test.why')), false, 'it opens no app');
set local role authenticated;
select pg_temp.finish('00000000-0000-0000-0000-0000000000d1');
select is(pg_temp.open(current_setting('test.why')), 'Stretch', 'a finished habit leaves the list');
select public.save_gate_app('whatsapp', 'specific_habits', '{00000000-0000-0000-0000-0000000000d3}');
select is(pg_temp.open(pg_temp.why('whatsapp')), 'Draw', 'the habit chosen for an app');
reset role;
update public.habits set hold_from = '00:00', hold_apps = '{snapchat}' where id = '00000000-0000-0000-0000-0000000000d3';
set local role authenticated;
select is(pg_temp.answer('snapchat'), 'redirect hold', 'a habit can hold Snapchat');
select is(pg_temp.open(pg_temp.why('snapchat')), 'Draw', 'and only that habit is named');
select is(pg_temp.open(pg_temp.why('instagram')), 'Stretch', 'not for an app it does not hold');
select is(pg_temp.open(pg_temp.why('evening')), 'Draw', 'the question of the evening names it too');
-- B's habits never mix in, and B's own code names only B's
select pg_temp.become('b');
select pg_temp.save('00000000-0000-0000-0000-0000000000e1', 'Secret of B', true);
select is(pg_temp.open(current_setting('test.why')), 'Stretch', 'A''s code never names a habit of B');
select set_config('test.token', (select token from public.connect_device('iPhone')), true);
select is(pg_temp.open(pg_temp.why('instagram')), 'Secret of B', 'and B''s code none of A');
reset role;
update public.gate_reasons set created_at = created_at - interval '61 minutes';
set local role anon;
select is(pg_temp.open(current_setting('test.why')), null, 'after an hour the code names nothing');
select pg_temp.ask('instagram');
reset role;
select is((select count(*)::int from public.gate_reasons where user_id::text like '%0b'), 1, 'and old codes are cleared away');

select * from finish();
rollback;
