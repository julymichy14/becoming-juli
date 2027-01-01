-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(18);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', who), true) $$;
grant execute on function pg_temp.become(text) to authenticated;
-- A 10-minute session that ended some seconds ago. "early": stopped halfway.
create function pg_temp.session(who text, ago integer, early boolean default false) returns void language sql as $$
  insert into public.wallet_sessions (id, user_id, kind, day, planned_minutes, used_minutes, started_at, ends_at)
    select gen_random_uuid(), ('00000000-0000-0000-0000-00000000000' || who)::uuid, 'leisure', now()::date, 10, 10,
      e - make_interval(mins => case when early then 5 else 10 end), e
      from (select now() - make_interval(secs => ago) as e) t $$;

set local role anon;
select throws_ok($$ select public.save_push_device('https://web.push.apple.com/a') $$, '42501', null, 'signed out: cannot add a device');
set local role authenticated;
select pg_temp.become('a');
select throws_ok('select endpoint from public.push_devices', '42501', null, 'the app cannot read addresses');
select throws_ok('select public.claim_ended_sessions()', '42501', null, 'the app cannot claim sessions');
select throws_ok($$ select public.save_push_device('https://example.com/a') $$, '23514', null, 'only real push services');
select throws_ok($$ select public.save_push_device('https://web.push.apple.com.example.com/a') $$, '23514', null, 'not one that looks alike');
select throws_ok($$ select public.save_push_device('http://web.push.apple.com/a') $$, '23514', null, 'and only encrypted');
select lives_ok($$ select public.save_push_device('https://fcm.googleapis.com/fcm/send/a') $$, 'Google is fine');
select public.save_push_device('https://web.push.apple.com/a');
select public.save_push_device('https://web.push.apple.com/a');
select pg_temp.become('b');
select public.save_push_device('https://web.push.apple.com/b');
select public.remove_push_device('https://web.push.apple.com/a');
reset role;
select is((select count(*) from public.push_devices where user_id::text ~ '0[ab]$'), 3::bigint, 'saved once each, and B cannot remove A''s');

select pg_temp.session('a', 30);
select pg_temp.session('b', 30, early => true);
select pg_temp.session('b', 900);
select pg_temp.session('b', -60);
set local role service_role;
select results_eq('select endpoint from public.claim_ended_sessions() order by 1',
  $$ values ('https://fcm.googleapis.com/fcm/send/a'), ('https://web.push.apple.com/a') $$,
  'only the session that just ran out is announced, on all of A''s devices');
select is_empty('select * from public.claim_ended_sessions()', 'and only once');
reset role;

set local role authenticated;
select public.save_push_device('https://web.push.apple.com/a');
reset role;
select is((select user_id::text from public.push_devices where endpoint = 'https://web.push.apple.com/a'),
  '00000000-0000-0000-0000-00000000000b', 'a device belongs to whoever signed in last');

-- A new session has begun before the old one was announced
select pg_temp.session('a', 20);
select pg_temp.session('a', -300);
select is_empty('select * from public.claim_ended_sessions()', 'no "minutes are up" while a new session is going');

-- A limit on devices
set local role authenticated;
select pg_temp.become('a');
select public.save_push_device('https://web.push.apple.com/many' || n) from generate_series(1, 15) n;
select public.save_push_device('https://web.push.apple.com/newest');
reset role;
select is((select count(*) from public.push_devices where user_id::text like '%0a'), 10::bigint, 'ten devices at most');
select ok(exists (select 1 from public.push_devices where endpoint like '%/newest'), 'and the newest is among them');

-- The clock only wakes the function when there is someone to tell, and never from this computer
delete from public.wallet_sessions where ends_at > now();
select pg_temp.session('b', 10);
select private.wake_session_end();
select is((select count(*) from net.http_request_queue), 0::bigint, 'no address set: nothing is sent');
insert into private.settings values ('session_end_url', 'http://localhost:1/never');
select private.wake_session_end();
select is((select count(*) from net.http_request_queue), 1::bigint, 'an ended session wakes the function');
select public.claim_ended_sessions();
select private.wake_session_end();
select is((select count(*) from net.http_request_queue), 1::bigint, 'and then it is quiet again');
select is((select schedule from cron.job where jobname = 'session-end'), '* * * * *', 'it looks every minute');

select * from finish();
rollback;
