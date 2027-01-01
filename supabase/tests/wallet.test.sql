-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(63);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');

create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'UTC')::date $$;
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', who), true) $$;
create function pg_temp.save(habit uuid, called text, reward integer, how text default 'check', needed boolean default false)
returns uuid language sql as $$
  select public.save_habit(called, 'fern', 20, '{1,2,3,4,5,6,7}', how, needed, reward, habit, p_is_new => true) $$;
create function pg_temp.finish(habit uuid) returns void language sql as $$ select public.complete_habit(habit, pg_temp.today()) $$;
create function pg_temp.undo(habit uuid) returns void language sql as $$ select public.undo_completion(habit, pg_temp.today()) $$;
create function pg_temp.balance() returns integer language sql as $$ select balance from public.wallet_today() $$;
-- now() stands still in a test, so let time pass by moving ends closer.
create function pg_temp.pass(seconds integer) returns void language sql security definer as $$
  update public.wallet_sessions set started_at = started_at - make_interval(secs => seconds),
    ends_at = ends_at - make_interval(secs => seconds) where user_id = '00000000-0000-0000-0000-00000000000a';
  update public.focus_timers set ends_at = ends_at - make_interval(secs => seconds) where user_id = '00000000-0000-0000-0000-00000000000a' $$;
-- As if the last visit was some days ago. Finished habits and the wallet move back with it.
create function pg_temp.sleep(days integer) returns void language sql security definer as $$
  update public.profiles set days_filled_through = days_filled_through - days where user_id = '00000000-0000-0000-0000-00000000000a';
  -- Far away first, so that no two days meet on the way.
  update public.habit_days set day = day - 1000 where user_id = '00000000-0000-0000-0000-00000000000a';
  update public.habit_days set day = day + 1000 - days where user_id = '00000000-0000-0000-0000-00000000000a';
  update public.wallet_sessions set day = day - days where user_id = '00000000-0000-0000-0000-00000000000a';
  update public.wallet_entries set day = day - days where user_id = '00000000-0000-0000-0000-00000000000a' $$;
create function pg_temp.timer_from_yesterday() returns void language sql security definer as $$
  insert into public.focus_timers (user_id, habit_id, day, target_minutes, ends_at)
    select user_id, habit_id, day, 20, now() from public.habit_days
      where name = 'Draw' and day = pg_temp.today() - 1 and user_id = '00000000-0000-0000-0000-00000000000a' $$;
grant execute on function pg_temp.timer_from_yesterday(), pg_temp.today(), pg_temp.become(text), pg_temp.save(uuid, text, integer, text, boolean),
  pg_temp.finish(uuid), pg_temp.undo(uuid), pg_temp.balance(), pg_temp.pass(integer), pg_temp.sleep(integer) to authenticated;

\set read '''00000000-0000-0000-0000-0000000000a1'''
\set draw '''00000000-0000-0000-0000-0000000000a2'''
\set walk '''00000000-0000-0000-0000-0000000000a3'''
\set must '''00000000-0000-0000-0000-0000000000a4'''
\set late '''00000000-0000-0000-0000-0000000000a5'''
\set s1 '''00000000-0000-0000-0000-0000000000c1'''
\set s2 '''00000000-0000-0000-0000-0000000000c2'''
\set s3 '''00000000-0000-0000-0000-0000000000c3'''
\set s4 '''00000000-0000-0000-0000-0000000000c4'''

set local role anon;
select throws_ok('select id from public.wallet_entries', '42501', null, 'signed out: cannot read entries');
select throws_ok('select id from public.wallet_sessions', '42501', null, 'signed out: cannot read sessions');
select throws_ok('select public.wallet_today()', '42501', null, 'signed out: cannot ask for the wallet');
select throws_ok($$ select public.start_session(gen_random_uuid(), 'leisure', 1, '', '{instagram}') $$, '42501', null, 'signed out: cannot start');

-- A habit finished before the wallet existed
set local role authenticated;
select pg_temp.become('a');
select pg_temp.save(:read, 'Read', 10);
reset role;
alter table public.habit_days disable trigger pay_habit;
set local role authenticated;
select pg_temp.finish(:read);
reset role;
alter table public.habit_days enable trigger pay_habit;
set local role authenticated;
select results_eq('select * from public.wallet_today()', $$ values (0, 0, 60, 60, 0, null::integer, null::text) $$, 'the wallet starts at zero');
select lives_ok(format('select pg_temp.undo(%L)', :read), 'undoing a habit from before the wallet works');
select is(pg_temp.balance(), 0, 'and takes nothing away');

-- The browser cannot write minutes
select throws_ok($$ insert into public.wallet_entries (user_id, day, kind, minutes) values (auth.uid(), now(), 'earned', 99) $$,
  '42501', null, 'A cannot give themselves minutes');
select throws_ok('update public.wallet_entries set minutes = 99', '42501', null, 'A cannot edit entries');
select throws_ok('delete from public.wallet_entries', '42501', null, 'A cannot delete entries');
select throws_ok($$ update public.wallet_sessions set ends_at = now() + interval '1 day' $$, '42501', null, 'A cannot extend a session');
select throws_ok('select private.balance(auth.uid())', '42501', null, 'A cannot call private functions');

-- Earning
select pg_temp.finish(:read);
select pg_temp.finish(:read);
select is(pg_temp.balance(), 10, 'finishing earns once, even when tapped twice');
select pg_temp.undo(:read);
select is(pg_temp.balance(), 0, 'undoing takes it back');
select pg_temp.finish(:read);
select is(pg_temp.balance(), 10, 'finishing again earns again');
select results_eq('select kind, minutes, label from public.wallet_entries order by id',
  $$ values ('earned', 10, 'Read'), ('reversed', -10, 'Read'), ('earned', 10, 'Read') $$, 'every step is on the statement');
select pg_temp.save(:walk, 'Walk', 0);
select lives_ok(format('select pg_temp.finish(%L)', :walk), 'a habit that earns nothing can be finished');
select pg_temp.save(:draw, 'Draw', 30, 'timer');
select public.start_timer(:draw, pg_temp.today());
select pg_temp.pass(1200);
select public.ensure_today();
select is(pg_temp.balance(), 40, 'a timer that ends earns too');

-- Spending
select throws_ok(format($$ select public.start_session(%L, 'leisure', 41, '', '{instagram}') $$, :s1), 'P0001', 'not_enough_minutes', 'cannot spend more than there is');
select throws_ok(format($$ select public.start_session(%L, 'leisure', 0, '', '{instagram}') $$, :s1), '23514', null, 'a session has at least a minute');
select throws_ok(format($$ select public.start_session(%L, 'leisure', -5, '', '{instagram}') $$, :s1), '23514', null, 'negative minutes are refused');
select throws_ok(format($$ select public.start_session(%L, 'leisure', null, '', '{instagram}') $$, :s1), '23502', null, 'so is no number at all');
select throws_ok(format($$ select public.start_session(%L, 'leisure', 5) $$, :s1), 'P0001', 'app_needed', 'a session is for apps you choose');
select public.start_session(:s1, 'leisure', 20, '', '{instagram}');
select public.start_session(:s1, 'leisure', 20, '', '{instagram}');
select results_eq('select balance, spent_today from public.wallet_today()', $$ values (20, 20) $$, 'starting spends once, even when sent twice');
select results_eq('select kind, planned_minutes, round(seconds_left) from public.current_session()',
  $$ values ('leisure', 20, 1200::double precision) $$, 'the session is going');
select throws_ok(format($$ select public.start_session(%L, 'leisure', 5, '', '{instagram}') $$, :s2), 'P0001', 'other_session', 'one session at a time');
select throws_ok(format('select pg_temp.undo(%L)', :draw), 'P0001', 'minutes_spent', 'spent minutes cannot be undone');
select is(pg_temp.balance(), 20, 'and the balance is unchanged');
select lives_ok(format('select pg_temp.undo(%L)', :read), 'a smaller habit can still be undone');
select pg_temp.finish(:read);

-- Ending early: 7 minutes and 30 seconds used
select pg_temp.pass(450);
select public.end_session(:s1);
select public.end_session(:s1);
select pg_temp.pass(1);
select results_eq('select balance, spent_today from public.wallet_today()', $$ values (32, 8) $$, 'whole unused minutes come back, once');
select is((select minutes from public.used_by_day() order by day desc limit 1), 8, 'the chart counts only what was used');
select ok((select count(*) between 50 and 56 and extract(isodow from min(day)) = 1 from public.used_by_day()), 'every day of eight weeks, from a Monday');
select results_eq('select used_minutes from public.wallet_sessions', $$ values (8) $$, 'and the session shows what was used');
select is_empty('select * from public.current_session()', 'it is over');

-- The daily limit
select public.save_limits(p_daily_limit => 15);
select throws_ok(format($$ select public.start_session(%L, 'leisure', 8, '', '{instagram}') $$, :s2), 'P0001', 'over_limit', 'the daily limit counts what was used today');
select public.start_session(:s2, 'leisure', 7, '', '{instagram}');
select pg_temp.pass(421);
select public.end_session(:s2);
select results_eq('select balance, spent_today from public.wallet_today()', $$ values (25, 15) $$, 'a session that ran out gives nothing back');
select public.save_limits(p_daily_limit => 60);

-- Creator Mode
select throws_ok(format($$ select public.start_session(%L, 'creator', 5, ' ', '{instagram}') $$, :s3), '23514', null, 'creating needs a purpose');
select throws_ok(format($$ select public.start_session(%L, 'creator', 5, 'Post a reel') $$, :s3), 'P0001', 'app_needed', 'and at least one app');
select throws_ok(format($$ select public.start_session(%L, 'creator', 5, 'Post a reel', '{myspace}') $$, :s3), '23514', null, 'that we know');
select pg_temp.save(:must, 'Devotional', 10, needed => true);
select throws_ok(format($$ select public.start_session(%L, 'creator', 5, 'Post a reel', '{instagram}') $$, :s3), 'P0001', 'habits_first',
  'required habits come before creating');
select throws_ok(format($$ select public.start_session(%L, 'leisure', 5, '', '{instagram}') $$, :s3), 'P0001', 'habits_first',
  'and before social media');
select pg_temp.finish(:must);
select public.start_session(:s3, 'creator', 5, ' Post a reel ', '{instagram}');
select results_eq('select purpose, apps, round(seconds_left) from public.current_session()',
  $$ values ('Post a reel', '{instagram}'::text[], 300::double precision) $$, 'then it starts');
select results_eq('select balance, spent_today from public.wallet_today()', $$ values (30, 20) $$, 'and costs minutes like any session');

-- B
select pg_temp.become('b');
select is_empty('select 1 from public.wallet_entries', 'B sees none of A''s entries');
select is_empty('select 1 from public.wallet_sessions', 'B sees none of A''s sessions');
select results_eq('select balance, spent_today from public.wallet_today()', $$ values (0, 0) $$, 'B has their own empty wallet');
select is((select sum(minutes) from public.used_by_day()), 0::bigint, 'and sees none of A''s use');
select public.end_session(:s3);
select throws_ok(format($$ select public.start_session(%L, 'leisure', 1, '', '{instagram}') $$, :s4), 'P0001', 'not_enough_minutes', 'B cannot spend A''s minutes');
select pg_temp.become('a');
select is((select count(*) from public.current_session()), 1::bigint, 'B cannot end A''s session');
select pg_temp.pass(301);

-- A new day
select pg_temp.sleep(1);
select public.save_limits(p_rollover_cap => 30);
select public.ensure_today();
select results_eq('select balance, spent_today from public.wallet_today()', $$ values (30, 0) $$, 'up to the cap comes along, and the limit starts over');
select pg_temp.finish(:must);
select public.ensure_today();
select is(pg_temp.balance(), 40, 'the cap only applies when the day changes');
select pg_temp.sleep(3);
select public.ensure_today();
select public.ensure_today();
select is(pg_temp.balance(), 30, 'after days away, what is over the cap expires once');
select results_eq($$ select minutes from public.wallet_entries where kind = 'expired' $$, $$ values (-10) $$, 'and the statement says so');
select public.delete_habit(:must);
select is(pg_temp.balance(), 30, 'deleting a habit keeps its minutes');

select throws_ok(format($$ select public.start_session(%L, 'leisure', 5, '', '{instagram}') $$, :s1), 'P0001', 'session_over', 'an old session is not silently started again');
select throws_ok('update public.profiles set rollover_cap_minutes = 999', '42501', null, 'limits change only through the function');
select throws_ok('select public.save_limits(p_rollover_cap => -1)', '23514', null, 'a limit cannot be negative');

-- A session that crosses midnight: 30 in the wallet, 10 more earned, 20 spent, then the day changes
select pg_temp.save(:late, 'Late', 30);
select pg_temp.finish(:late);
select public.start_session(:s4, 'leisure', 20, '', '{instagram}');
select is(pg_temp.balance(), 40, 'before midnight');
select pg_temp.sleep(1);
select public.ensure_today();
select is(pg_temp.balance(), 30, 'the new day keeps the cap');
select public.end_session(:s4);
select is(pg_temp.balance(), 30, 'and minutes returned after midnight do not go over it');
select pg_temp.pass(1);

-- A timer that crosses midnight pays the same whether the app was open or not
select pg_temp.timer_from_yesterday();
select public.ensure_today();
select is(pg_temp.balance(), 30, 'a timer from yesterday counts as yesterday''s minutes');
select pg_temp.finish(:late);
select is(pg_temp.balance(), 60, 'today''s minutes are not touched by the cap');

-- Changing the cap after midnight, before anything else was opened
select public.save_limits(p_rollover_cap => 60);
select pg_temp.sleep(1);
select public.save_limits(p_rollover_cap => 10);
select public.ensure_today();
select is(pg_temp.balance(), 60, 'a new cap does not reach back to last night');

select * from finish();
rollback;
