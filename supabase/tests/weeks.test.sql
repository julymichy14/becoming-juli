-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(37);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', who), true) $$;
-- The Monday of some weeks ago. At least two, so no test depends on the hour it runs at.
create function pg_temp.week(ago integer) returns date language sql as $$
  select date_trunc('week', now() at time zone 'UTC')::date - 7 * ago $$;
-- A past week of one habit, written down the way the app would have. `done` names its finished days, 0 is Monday.
create function pg_temp.past(habit uuid, ago integer, planned integer[], done integer[]) returns void
language sql security definer as $$
  insert into public.habit_days (habit_id, day, user_id, name, plant, duration_minutes, verification, required, reward_minutes)
    select h.id, pg_temp.week(ago) + d, h.user_id, h.name, h.plant, h.duration_minutes, h.verification, true, h.reward_minutes
      from public.habits h, unnest(planned) d where h.id = habit;
  update public.habit_days set completed_at = now() where habit_id = habit and day - pg_temp.week(ago) = any (done) $$;
create function pg_temp.habit(ago integer, habit text) returns text language sql as $$
  select (h->>'done') || ' of ' || (h->>'planned') || ', ' || (h->>'minutes') || ' min'
    from public.letters(pg_temp.week(ago)) l, jsonb_array_elements(l.habits) h
    where l.week = pg_temp.week(ago) and h->>'name' = habit $$;
grant execute on function pg_temp.become(text), pg_temp.week(integer), pg_temp.past(uuid, integer, integer[], integer[]),
  pg_temp.habit(integer, text) to authenticated;
\set read '''00000000-0000-0000-0000-0000000000a1'''
\set walk '''00000000-0000-0000-0000-0000000000a2'''
\set tidy '''00000000-0000-0000-0000-0000000000a3'''

-- When a letter opens
select is(private.letter_is_open('2026-12-28', '2027-01-03 17:59:59'), false, 'closed just before Sunday 18:00');
select is(private.letter_is_open('2026-12-28', '2027-01-03 18:00'), true, 'open from Sunday 18:00');
select is(private.monday('2027-01-03'), '2026-12-28'::date, 'Sunday belongs to the Monday before it');
select is(private.monday('2026-12-28'), '2026-12-28'::date, 'Monday belongs to itself');

set local role anon;
select throws_ok('select * from public.letters()', '42501', null, 'signed out: no letters');
select throws_ok('select week from public.weeks', '42501', null, 'signed out: no weeks');
select throws_ok('select week from public.week_habits', '42501', null, 'signed out: no habits of a week');

set local role authenticated;
select pg_temp.become('a');
select public.save_habit('Read', 'lavender', 25, '{1,2,3,4,5,6,7}', 'timer', true, 10, :read, 'Mind', p_is_new => true);
select public.save_habit('Walk', 'cosmos', 30, '{1,2,3,4,5,6,7}', 'check', true, 10, :walk, 'Body', p_is_new => true);
select public.save_habit('Tidy', 'daisy', 10, '{1,2,3,4,5,6,7}', 'check', true, 0, :tidy, p_is_new => true);
select is_empty('select * from public.letters() where week < pg_temp.week(1)', 'no letters before there is a week');

select pg_temp.past(:read, 2, '{0,1,2,3,4,5,6}', '{0,1,2,3}');
select pg_temp.past(:walk, 2, '{0,1,2}', '{0,1,2}');
select pg_temp.past(:walk, 3, '{0,2}', '{0}');
select public.ensure_today();
select is((select count(*) from public.weeks), 2::bigint, 'opening the app keeps the weeks that are over');
select public.ensure_today();
select is((select count(*) from public.weeks), 2::bigint, 'only once');
select is(pg_temp.habit(2, 'Read'), '4 of 7, 100 min', 'a timer habit: done, planned and measured minutes');
select is(pg_temp.habit(2, 'Walk'), '3 of 3, 0 min', 'minutes that were not measured are not claimed');
select results_eq('select minutes_earned, minutes_spent, days from public.letters(pg_temp.week(2)) where week = pg_temp.week(2)',
  $$ values (70, 0, 7) $$, 'the minutes earned, and the days with habits');
select results_eq('select week from public.letters(pg_temp.week(2))',
  'select pg_temp.week(n) from generate_series(2, 3) n', 'one letter comes with the week before it');
select is((select bool_or(can_change) from public.letters(pg_temp.week(2))), false, 'a past week cannot change');

-- Nothing that happens to a habit later changes a kept week
select public.save_habit('Read more', 'rose', 60, '{1}', 'check', false, 50, :read, 'Joy');
select is(pg_temp.habit(2, 'Read'), '4 of 7, 100 min', 'a changed habit leaves the week alone');
select public.delete_habit(:read);
select is(pg_temp.habit(2, 'Read'), '4 of 7, 100 min', 'and so does a deleted one');
select is((select plant || ' ' || category from public.week_habits where week = pg_temp.week(2) and habit_id = :read),
  'lavender Mind', 'with its own flower and category');

-- Deleted before the week was kept
select pg_temp.past(:tidy, 4, '{0,1,2,3}', '{1,2}');
select pg_temp.past(:walk, 4, '{0,1}', '{}');
reset role;
insert into public.focus_timers (user_id, habit_id, day, target_minutes, time_left)
  select user_id, habit_id, day, 30, interval '5 minutes' from public.habit_days where habit_id = :walk and day = pg_temp.week(4);
update public.habits set verification = 'timer' where id = :walk;
set local role authenticated;
select public.ensure_today();
select is_empty('select 1 from public.weeks where week = pg_temp.week(4)', 'a week waits for its paused timer');
select is(pg_temp.habit(4, 'Tidy'), '2 of 4, 0 min', 'but its letter can be read');
select public.delete_habit(:tidy);
select is(pg_temp.habit(4, 'Tidy'), '2 of 4, 0 min', 'a habit deleted meanwhile keeps its blooms');
select public.stop_timer(:walk, pg_temp.week(4));
select public.ensure_today();
select is((select count(*) from public.weeks where week = pg_temp.week(4)), 1::bigint, 'then the week is kept');
select is(pg_temp.habit(4, 'Tidy'), '2 of 4, 0 min', 'with the deleted habit');
select is(pg_temp.habit(4, 'Walk'), '0 of 2, 0 min', 'and the one that was not done');

-- Breaks
reset role;
insert into public.breaks values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', 'vacation', pg_temp.week(5), pg_temp.week(5) + 2);
insert into public.breaks values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', 'vacation', pg_temp.week(6), pg_temp.week(6) + 6);
set local role authenticated;
select pg_temp.past(:walk, 5, '{0,1,2,3,4}', '{1,3}');
select pg_temp.past(:walk, 6, '{0,1}', '{}');
select is(pg_temp.habit(5, 'Walk'), '2 of 3, 60 min', 'a break is not missed, but a habit done on it still blooms');
select results_eq('select days, habits from public.letters(pg_temp.week(6)) where week = pg_temp.week(6)',
  $$ values (0, '[]'::jsonb) $$, 'a week of vacation counts nothing');

-- A session from that week that is still going
select pg_temp.past(:walk, 7, '{0}', '{0}');
reset role;
insert into public.wallet_sessions (id, user_id, kind, day, planned_minutes, used_minutes, ends_at)
  values (:read, '00000000-0000-0000-0000-00000000000a', 'leisure', pg_temp.week(7), 15, 15, now() + interval '5 minutes');
insert into public.wallet_entries (user_id, day, kind, minutes)
  values ('00000000-0000-0000-0000-00000000000a', pg_temp.week(7), 'spent', -15);
set local role authenticated;
select public.ensure_today();
select is_empty('select 1 from public.weeks where week = pg_temp.week(7)', 'a week waits for its session');
select public.end_session(:read);
reset role;
update public.wallet_sessions set ends_at = now() where id = :read; -- inside a test, now() stands still
set local role authenticated;
select public.ensure_today();
select ok((select minutes_spent between 10 and 11 from public.weeks where week = pg_temp.week(7)), 'then counts what it really used');

-- Only through the functions, and only yours
select throws_ok('insert into public.weeks values (auth.uid(), pg_temp.week(9), 1, 1, 1)', '42501', null, 'a week cannot be written');
select throws_ok('update public.week_habits set done = 1', '42501', null, 'or changed');
select throws_ok('delete from public.weeks', '42501', null, 'or removed');
select throws_ok('select * from private.count_habits(auth.uid(), pg_temp.week(2))', '42501', null, 'the inner functions stay inside');
select is(jsonb_array_length(public.export_my_data()->'weeks'), 6, 'the copy of your data has every week');
select is(public.export_my_data()->'weeks'->0->'habits'->0->>'name', 'Walk', 'with its habits');
select pg_temp.become('b');
select is_empty('select * from public.letters()', 'B has no letters');
select is_empty('select week from public.weeks union all select week from public.week_habits', 'and cannot see A''s weeks');
select throws_ok(format('select public.delete_habit(%L)', :walk), 'P0001', 'not_found', 'or touch A''s habits');

select * from finish();
rollback;
