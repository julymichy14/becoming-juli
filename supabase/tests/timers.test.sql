-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(33);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');

create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'UTC')::date $$;
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', who), true) $$;
create function pg_temp.save(habit uuid, called text, is_new boolean default false, how text default 'timer',
  minutes integer default 20, days smallint[] default '{1,2,3,4,5,6,7}')
returns uuid language sql as $$
  select public.save_habit(called, 'fern', minutes, days, how, true, 10, habit, p_is_new => is_new) $$;
-- now() stands still in a test, so let time pass by moving the timer's end closer.
create function pg_temp.pass(minutes integer) returns void language sql security definer as $$
  update public.focus_timers set ends_at = ends_at - make_interval(mins => minutes) $$;
grant execute on function pg_temp.today(), pg_temp.become(text), pg_temp.pass(integer),
  pg_temp.save(uuid, text, boolean, text, integer, smallint[]) to authenticated;

\set read '''00000000-0000-0000-0000-0000000000a1'''
\set draw '''00000000-0000-0000-0000-0000000000a2'''
\set walk '''00000000-0000-0000-0000-0000000000a3'''

set local role anon;
select throws_ok('select 1 from public.focus_timers', '42501', null, 'signed out: cannot read timers');
select throws_ok('select public.current_timer()', '42501', null, 'signed out: cannot ask for a timer');
select throws_ok($$ select public.start_timer(gen_random_uuid(), current_date) $$, '42501', null, 'signed out: cannot start');

set local role authenticated;
select pg_temp.become('a');
select pg_temp.save(:read, 'Read', true);
select pg_temp.save(:draw, 'Draw', true);
select pg_temp.save(:walk, 'Walk', true, 'check');
select is_empty('select * from public.current_timer()', 'no timer at first');
select throws_ok($$ insert into public.focus_timers (user_id) values (auth.uid()) $$, '42501', null, 'A cannot insert a timer');
select throws_ok('update public.focus_timers set ends_at = now()', '42501', null, 'A cannot shorten a timer directly');
select throws_ok('delete from public.focus_timers', '42501', null, 'A cannot delete a timer directly');

-- Starting
select throws_ok(format('select public.complete_habit(%L, pg_temp.today())', :read), 'P0001', 'timer_needed',
  'a timer habit cannot simply be marked done');
select throws_ok(format('select public.start_timer(%L, pg_temp.today())', :walk), 'P0001', 'not_found',
  'only timer habits have a timer');
select throws_ok(format('select public.start_timer(%L, pg_temp.today() - 1)', :read), 'P0001', 'new_day',
  'a timer cannot start for another day');
select public.start_timer(:read, pg_temp.today());
select results_eq('select name, target_minutes, running, seconds_left from public.current_timer()',
  $$ values ('Read', 20, true, 1200::double precision) $$, 'it starts with the full time');
select pg_temp.pass(5);
select public.start_timer(:read, pg_temp.today());
select results_eq('select seconds_left from public.current_timer()', $$ values (900::double precision) $$,
  'starting twice does not start over');
select throws_ok(format('select public.start_timer(%L, pg_temp.today())', :draw), 'P0001', 'other_timer', 'one timer at a time');

-- Pausing
select public.pause_timer(:draw, pg_temp.today());
select results_eq('select running from public.current_timer()', $$ values (true) $$, 'pausing another habit does nothing');
select public.pause_timer(:read, pg_temp.today());
select pg_temp.pass(60);
select public.pause_timer(:read, pg_temp.today());
select results_eq('select running, seconds_left from public.current_timer()', $$ values (false, 900::double precision) $$,
  'no time passes while paused, and pausing twice is harmless');
select public.resume_timer(:read, pg_temp.today());
select public.resume_timer(:read, pg_temp.today());
select results_eq('select running, seconds_left from public.current_timer()', $$ values (true, 900::double precision) $$,
  'it resumes where it was');

-- B
select pg_temp.become('b');
select throws_ok('select user_id from public.focus_timers', '42501', null, 'columns the app does not use stay closed');
select is_empty('select 1 from public.focus_timers', 'B does not see A''s timer');
select is_empty('select * from public.current_timer()', 'B has no timer');
select throws_ok(format('select public.start_timer(%L, pg_temp.today())', :read), 'P0001', 'not_found', 'B cannot start A''s habit');
select public.pause_timer(:read, pg_temp.today());
select public.stop_timer(:read, pg_temp.today());
select pg_temp.become('a');
select results_eq('select running, seconds_left from public.current_timer()', $$ values (true, 900::double precision) $$,
  'B cannot pause or stop A''s timer');

-- Finishing
select pg_temp.pass(14);
select public.ensure_today();
select results_eq($$ select completed_at from public.habit_days where name = 'Read' $$, $$ values (null::timestamptz) $$,
  'one minute early is not done');
select pg_temp.pass(31);
select public.ensure_today();
select results_eq($$ select completed_at from public.habit_days where name = 'Read' $$,
  $$ values (now() - interval '30 minutes') $$, 'it is done at the moment it ended, not when the app was opened');
select is_empty('select 1 from public.focus_timers', 'and the timer is gone');
select public.start_timer(:read, pg_temp.today());
select is_empty('select 1 from public.focus_timers', 'a finished habit does not start again');
select public.undo_completion(:read, pg_temp.today());
select public.ensure_today();
select results_eq($$ select completed_at from public.habit_days where name = 'Read' $$, $$ values (null::timestamptz) $$,
  'undoing it stays undone');

-- Stopping, and changing the habit meanwhile
select public.start_timer(:read, pg_temp.today());
select public.stop_timer(:read, pg_temp.today());
select results_eq($$ select completed_at from public.habit_days where name = 'Read' $$, $$ values (null::timestamptz) $$,
  'stopping early does not finish the habit');
select public.start_timer(:read, pg_temp.today());
select pg_temp.save(:read, 'Read', minutes => 45);
select results_eq('select target_minutes, seconds_left from public.current_timer()', $$ values (20, 1200::double precision) $$,
  'changing the minutes leaves a running timer alone');
select pg_temp.save(:read, 'Read', how => 'check');
select is_empty('select 1 from public.focus_timers', 'choosing another way to finish ends its timer');
select pg_temp.save(:read, 'Read');
select public.start_timer(:read, pg_temp.today());
select public.set_habit_status(:read, 'paused');
select is_empty('select 1 from public.focus_timers', 'pausing the habit ends its timer');
select public.set_habit_status(:read, 'active');

-- Past midnight: move the day and its timer to yesterday
select public.start_timer(:read, pg_temp.today());
reset role;
alter table public.focus_timers drop constraint focus_timers_habit_id_day_fkey;
update public.habit_days set day = day - 1 where habit_id = :read;
update public.focus_timers set day = day - 1;
set local role authenticated;
select public.ensure_today();
select results_eq('select day from public.current_timer()', $$ values (pg_temp.today() - 1) $$, 'it keeps running after midnight');
select public.pause_timer(:read, pg_temp.today() - 1);
select public.resume_timer(:read, pg_temp.today() - 1);
select pg_temp.pass(20);
select public.ensure_today();
select results_eq($$ select day, completed_at is not null from public.habit_days where name = 'Read' order by day $$,
  $$ values (pg_temp.today() - 1, true), (pg_temp.today(), false) $$, 'and counts for the day it was started');

-- Archived after midnight, while yesterday's timer is still running
reset role;
insert into public.focus_timers (user_id, habit_id, day, target_minutes, ends_at)
  values ('00000000-0000-0000-0000-00000000000a', :read, pg_temp.today() - 1, 20, now() + interval '5 minutes');
set local role authenticated;
select public.set_habit_status(:read, 'archived');
select is_empty('select 1 from public.focus_timers', 'archiving also ends a timer from yesterday');

select * from finish();
rollback;
