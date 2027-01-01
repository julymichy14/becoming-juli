-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(56);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');

-- now() stands still inside a transaction, so tests move the marker back instead of the clock.
create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'UTC')::date $$;
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', who), true) $$;
create function pg_temp.add(habit text, days smallint[] default '{1,2,3,4,5,6,7}', how text default 'check')
returns uuid language sql as $$
  select public.save_habit(habit, 'fern', 20, days, how, true, 10, gen_random_uuid(), p_is_new => true) $$;
create function pg_temp.id(habit text) returns uuid language sql as $$ select id from public.habits where name = habit $$;
-- The weekday number of today plus an offset, and all the other weekdays
create function pg_temp.dow(plus integer default 0) returns smallint language sql as $$
  select extract(isodow from pg_temp.today() + plus)::smallint $$;

-- New functions start closed, so open these helpers for the test.
grant execute on function pg_temp.today(), pg_temp.become(text), pg_temp.add(text, smallint[], text), pg_temp.id(text),
  pg_temp.dow(integer) to authenticated;

-- Signed out
set local role anon;
select throws_ok('select id from public.habits', '42501', null, 'signed out: cannot read habits');
select throws_ok('select day from public.habit_days', '42501', null, 'signed out: cannot read days');
select throws_ok('select public.ensure_today()', '42501', null, 'signed out: cannot call functions');

-- A creates habits
set local role authenticated;
select pg_temp.become('a');
select is(public.ensure_today(), pg_temp.today(), 'today is the date in the profile timezone');
select is_empty('select 1 from public.habits', 'a new account has no habits');
select lives_ok($$ select pg_temp.add(E' \n Read \t') $$, 'A adds a habit');
select results_eq('select name, status from public.habits', $$ values ('Read', 'active') $$, 'the name is trimmed');
select results_eq('select name, day, completed_at is null from public.habit_days',
  $$ values ('Read', pg_temp.today(), true) $$, 'it appears today, and not on earlier days');
select pg_temp.add('Tomorrow only', array[pg_temp.dow(1)]);
select is_empty($$ select 1 from public.habit_days where name = 'Tomorrow only' $$, 'an unscheduled day has no row');

select throws_ok($$ select pg_temp.add('   ') $$, '23514', null, 'a name is needed');
select throws_ok($$ select pg_temp.add('x', '{}') $$, '23514', null, 'at least one weekday is needed');
select throws_ok($$ select pg_temp.add('x', '{8}') $$, '23514', null, 'weekdays must be real');
select pg_temp.add('Twice', '{3,1,3}');
select results_eq($$ select weekdays from public.habits where name = 'Twice' $$, $$ values ('{1,3}'::smallint[]) $$,
  'weekdays are sorted, without repeats');
select public.delete_habit(pg_temp.id('Twice'));

-- Tapping "Add" again after a lost reply
select public.save_habit('Once', 'fern', 5, array[pg_temp.dow(1)], 'check', true, 0,
  '00000000-0000-0000-0000-000000000001', p_is_new => true);
select lives_ok($$ select public.save_habit('Once only', 'fern', 5, array[pg_temp.dow(1)], 'check', true, 0,
  '00000000-0000-0000-0000-000000000001', p_is_new => true) $$, 'adding the same habit again is harmless');
select results_eq($$ select name from public.habits where name like 'Once%' $$, $$ values ('Once only') $$,
  'and leaves one habit, with the latest details');

-- The browser cannot go around the functions
select throws_ok($$ insert into public.habits (name) values ('x') $$, '42501', null, 'A cannot insert habits directly');
select throws_ok($$ update public.habits set name = 'x' $$, '42501', null, 'A cannot edit habits directly');
select throws_ok('delete from public.habits', '42501', null, 'A cannot delete habits directly');
select throws_ok('update public.habit_days set completed_at = now()', '42501', null, 'A cannot edit days directly');
select throws_ok('delete from public.habit_days', '42501', null, 'A cannot delete days directly');
select throws_ok('select private.fill_days(null)', '42501', null, 'A cannot call the private function');

-- Finishing
select throws_ok($$ select public.complete_habit(pg_temp.id('Read'), pg_temp.today() - 1) $$, 'P0001', 'new_day',
  'an earlier day cannot be finished');
select throws_ok($$ select public.complete_habit(pg_temp.id('Tomorrow only'), pg_temp.today()) $$, 'P0001', 'not_found',
  'a habit that is not scheduled today cannot be finished');
select lives_ok($$ select public.complete_habit(pg_temp.id('Read'), pg_temp.today()) $$, 'A finishes a habit');
select lives_ok($$ select public.complete_habit(pg_temp.id('Read'), pg_temp.today(), 'second tap') $$,
  'finishing twice is harmless');
select results_eq($$ select completed_at is not null, reflection from public.habit_days where name = 'Read' $$,
  $$ values (true, null::text) $$, 'and the second tap changes nothing');

-- Flowers
select lives_ok($$ select public.save_habit('Read', 'forget_me_not', 20, '{1,2,3,4,5,6,7}', 'check', true, 10,
  p_id => pg_temp.id('Read')) $$, 'a habit can have one of the new flowers');
select is((select plant from public.habits where name = 'Read'), 'forget_me_not', 'and keeps it');
select throws_ok($$ select public.save_habit('Read', 'cactus', 20, '{1,2,3,4,5,6,7}', 'check', true, 10,
  p_id => pg_temp.id('Read')) $$, '23514', null, 'but not one the app cannot draw');

-- B sees and changes nothing of A's
select set_config('test.read_id', pg_temp.id('Read')::text, true);
select pg_temp.become('b');
select is_empty('select 1 from public.habits', 'B sees none of A''s habits');
select is_empty('select 1 from public.habit_days', 'B sees none of A''s days');
select throws_ok($$ select public.save_habit('Mine', 'fern', 5, '{1}', 'check', true, 0,
  p_id => current_setting('test.read_id')::uuid) $$, 'P0001', 'not_found', 'B cannot edit A''s habit');
select throws_ok($$ select public.save_habit('Mine', 'fern', 5, '{1}', 'check', true, 0,
  current_setting('test.read_id')::uuid, p_is_new => true) $$, 'P0001', 'not_found', 'B cannot take over A''s habit id');
select throws_ok($$ select public.set_habit_status(current_setting('test.read_id')::uuid, 'archived') $$,
  'P0001', 'not_found', 'B cannot archive A''s habit');
select throws_ok($$ select public.delete_habit(current_setting('test.read_id')::uuid) $$,
  'P0001', 'not_found', 'B cannot delete A''s habit');
select throws_ok($$ select public.complete_habit(current_setting('test.read_id')::uuid, pg_temp.today()) $$,
  'P0001', 'not_found', 'B cannot finish A''s habit');
select throws_ok($$ select public.undo_completion(current_setting('test.read_id')::uuid, pg_temp.today()) $$,
  'P0001', 'not_found', 'B cannot undo A''s habit');

-- Editing after finishing keeps what was done; undoing lets today follow the plan again
select pg_temp.become('a');
select public.save_habit('Read more', 'olive', 30, '{1,2,3,4,5,6,7}', 'reflection', false, 5, p_id => pg_temp.id('Read'));
select results_eq('select name, duration_minutes from public.habit_days', $$ values ('Read', 20) $$,
  'a finished day keeps its old name and duration');
select public.undo_completion(pg_temp.id('Read more'), pg_temp.today());
select results_eq('select name, duration_minutes, completed_at from public.habit_days',
  $$ values ('Read more', 30, null::timestamptz) $$, 'once undone, today follows the new plan');
select throws_ok($$ select public.complete_habit(pg_temp.id('Read more'), pg_temp.today(), E' \n\t ') $$,
  'P0001', 'reflection_needed', 'a reflection habit needs some words');
select public.complete_habit(pg_temp.id('Read more'), pg_temp.today(), ' It was good. ');
select public.undo_completion(pg_temp.id('Read more'), pg_temp.today());
select results_eq('select reflection from public.habit_days', $$ values ('It was good.') $$,
  'undoing keeps the reflection');
select public.set_habit_status(pg_temp.id('Read more'), 'paused');
select results_eq('select reflection from public.habit_days', $$ values ('It was good.') $$,
  'pausing after an undo keeps the reflection too');
select public.set_habit_status(pg_temp.id('Read more'), 'active');
select public.save_habit('Read more', 'olive', 30, '{1,2,3,4,5,6,7}', 'check', false, 5, p_id => pg_temp.id('Read more'));
select public.complete_habit(pg_temp.id('Read more'), pg_temp.today());
select results_eq('select completed_at is not null, reflection from public.habit_days',
  $$ values (true, 'It was good.') $$, 'finishing without words keeps the earlier ones');

-- Three days away. The edit happens before anything else, as if it were the first tap on return.
reset role;
update public.profiles set days_filled_through = pg_temp.today() - 4 where user_id::text like '%a';
delete from public.habit_days;
set local role authenticated;
select public.save_habit('Renamed', 'fern', 20, array[pg_temp.dow()], 'check', true, 10, p_id => pg_temp.id('Read more'));
select results_eq($$ select name, day from public.habit_days where name <> 'Tomorrow only' order by day $$,
  $$ values ('Read more', pg_temp.today() - 3), ('Read more', pg_temp.today() - 2), ('Read more', pg_temp.today() - 1),
            ('Renamed', pg_temp.today()) $$, 'days away are filled with the old plan, today with the new one');
select public.ensure_today();
select results_eq('select count(*) from public.habit_days', $$ values (4::bigint) $$, 'running it again adds nothing');

-- Pausing and archiving
select public.set_habit_status(pg_temp.id('Renamed'), 'paused');
select is_empty($$ select 1 from public.habit_days where day = pg_temp.today() $$, 'a paused habit leaves today');
reset role;
update public.profiles set days_filled_through = pg_temp.today() - 8 where user_id::text like '%a';
set local role authenticated;
select public.set_habit_status(pg_temp.id('Renamed'), 'active');
select results_eq($$ select count(*) from public.habit_days where name = 'Renamed' $$, $$ values (1::bigint) $$,
  'resuming brings back today, without marking the paused days');
select public.set_habit_status(pg_temp.id('Renamed'), 'archived');
select results_eq($$ select count(*) from public.habit_days where name = 'Read more' $$, $$ values (3::bigint) $$,
  'archiving keeps history');
select throws_ok($$ select public.set_habit_status(pg_temp.id('Renamed'), 'gone') $$, '23514', null, 'status must be known');

-- Traveling west to a date that is already history. "Yesterday" stands in for it by
-- moving the marker: today was written down as past, and tomorrow already has a row.
select public.delete_habit(pg_temp.id('Tomorrow only'));
select public.delete_habit(pg_temp.id('Once only'));
select pg_temp.add('West');
reset role;
update public.profiles set days_filled_through = pg_temp.today() where user_id::text like '%a';
insert into public.habit_days (habit_id, day, user_id, name, plant, duration_minutes, verification, required, reward_minutes)
  select habit_id, day + 1, user_id, name, plant, duration_minutes, verification, required, reward_minutes
  from public.habit_days where name = 'West';
set local role authenticated;
select public.save_habit('West renamed', 'fern', 20, '{1,2,3,4,5,6,7}', 'check', true, 10, p_id => pg_temp.id('West'));
select results_eq($$ select name, day from public.habit_days where name like 'West%' $$, $$ values ('West', pg_temp.today()) $$,
  'a past day keeps its old name, and the unfinished day ahead is forgotten');
select public.set_habit_status(pg_temp.id('West renamed'), 'paused');
select results_eq($$ select name from public.habit_days where name like 'West%' $$, $$ values ('West') $$,
  'pausing does not remove a past day either');
select public.set_habit_status(pg_temp.id('West renamed'), 'active');
select lives_ok($$ select public.complete_habit(pg_temp.id('West renamed'), pg_temp.today()) $$,
  'and it can still be finished, because it is today again');
select pg_temp.add('Added in the west');
select results_eq($$ select day from public.habit_days where name = 'Added in the west' $$, $$ values (pg_temp.today()) $$,
  'a new habit still appears today');

-- Traveling: these two places are always on different dates
update public.profiles set timezone = 'Pacific/Kiritimati';
select is(public.ensure_today(), (now() at time zone 'Pacific/Kiritimati')::date, 'traveling east: today moves on');
update public.profiles set timezone = 'Pacific/Midway';
select is(public.ensure_today(), (now() at time zone 'Pacific/Midway')::date, 'traveling west: an earlier today still works');

-- Deleting
select public.delete_habit(pg_temp.id('Renamed'));
select is_empty($$ select 1 from public.habit_days where name in ('Read more', 'Renamed') $$,
  'deleting removes the history too');

select * from finish();
rollback;
