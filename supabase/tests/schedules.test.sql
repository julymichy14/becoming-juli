-- When a habit is planned: by month, by year, every few days, and between two dates.
begin;
select plan(31);

-- The planned days between two dates, for a habit that is never stored.
create function pg_temp.days(p_plan jsonb, p_from date, p_to date) returns text language sql as $$
  select coalesce(string_agg(to_char(d, 'YYYY-MM-DD'), ' ' order by d), '')
    from (select p_from + i as d from generate_series(0, p_to - p_from) i) x
    where private.planned_on(jsonb_populate_record(null::public.habits, '{"weekdays":[1,2,3,4,5,6,7]}'::jsonb || p_plan), d)
$$;

select is(pg_temp.days('{"repeats":"weekly","weekdays":[1,3]}', '2027-01-01', '2027-01-10'), '2027-01-04 2027-01-06', 'weekly, as before');
select is(pg_temp.days('{"repeats":"month_weekday","repeat_week":1,"weekdays":[1]}', '2027-01-01', '2027-04-30'),
  '2027-01-04 2027-02-01 2027-03-01 2027-04-05', 'the first Monday of each month');
select is(pg_temp.days('{"repeats":"month_weekday","repeat_week":4,"weekdays":[5]}', '2027-01-01', '2027-02-28'),
  '2027-01-22 2027-02-26', 'the fourth Friday');
select is(pg_temp.days('{"repeats":"month_weekday","repeat_week":5,"weekdays":[7]}', '2027-01-01', '2027-03-31'),
  '2027-01-31 2027-02-28 2027-03-28', 'the last Sunday, also when it is the fourth');
select is(pg_temp.days('{"repeats":"month_day","repeat_day":15}', '2027-01-01', '2027-03-10'), '2027-01-15 2027-02-15', 'the 15th');
select is(pg_temp.days('{"repeats":"month_day","repeat_day":31}', '2027-01-01', '2027-04-30'),
  '2027-01-31 2027-02-28 2027-03-31 2027-04-30', 'the 31st is the last day of a shorter month');
select is(pg_temp.days('{"repeats":"yearly","repeat_month":3,"repeat_day":4}', '2027-01-01', '2028-12-31'),
  '2027-03-04 2028-03-04', 'once a year');
select is(pg_temp.days('{"repeats":"yearly","repeat_month":2,"repeat_day":29}', '2027-01-01', '2028-12-31'),
  '2027-02-28 2028-02-29', 'February 29 does not skip a year');
select is(pg_temp.days('{"repeats":"every_days","repeat_every":3,"starts_on":"2027-01-02"}', '2026-12-28', '2027-01-10'),
  '2027-01-02 2027-01-05 2027-01-08', 'every three days, never before it begins');
select is(pg_temp.days('{"repeats":"every_weeks","repeat_every":2,"starts_on":"2027-01-04"}', '2027-01-01', '2027-02-10'),
  '2027-01-04 2027-01-18 2027-02-01', 'every two weeks');
select is(pg_temp.days('{"repeats":"every_months","repeat_every":3,"starts_on":"2026-11-30"}', '2026-11-01', '2027-08-31'),
  '2026-11-30 2027-02-28 2027-05-30 2027-08-30', 'every three months, across a new year');
select is(pg_temp.days('{"repeats":"weekly","starts_on":"2027-01-05","ends_on":"2027-01-07"}', '2027-01-01', '2027-01-31'),
  '2027-01-05 2027-01-06 2027-01-07', 'only between two dates');

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'), ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
create function pg_temp.add(p_name text, p_repeats text, p_week integer default null, p_day integer default null,
  p_month integer default null, p_every integer default null, p_start date default null, p_end date default null,
  p_id uuid default gen_random_uuid(), p_weekdays smallint[] default '{1,2,3,4,5,6,7}') returns uuid language sql as $$
  select public.save_habit(p_name => p_name, p_plant => 'olive', p_duration_minutes => 10, p_weekdays => p_weekdays,
    p_verification => 'check', p_required => true, p_reward_minutes => 10, p_id => p_id, p_is_new => true,
    p_repeats => p_repeats, p_repeat_week => p_week, p_repeat_day => p_day, p_repeat_month => p_month,
    p_repeat_every => p_every, p_starts_on => p_start, p_ends_on => p_end)
$$;
create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'UTC')::date $$;
update public.profiles set timezone = 'UTC';
-- New functions start closed, so open these helpers for the test.
grant execute on function pg_temp.today(),
  pg_temp.add(text, text, integer, integer, integer, integer, date, date, uuid, smallint[]) to authenticated;

set local role anon;
select throws_ok('select * from public.next_days()', '42501', null, 'signed out: no next days');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$ select private.planned_on(null::public.habits, current_date) $$, '42501', null, 'the rule itself is private');
select throws_ok($$ select pg_temp.add('x', 'sometimes') $$, '23514', null, 'only the known plans');
select throws_ok($$ select pg_temp.add('x', 'month_weekday') $$, '23514', null, 'a week of the month is needed');
select throws_ok($$ select pg_temp.add('x', 'month_day') $$, '23514', null, 'a date is needed');
select throws_ok($$ select pg_temp.add('x', 'month_day', p_day => 32) $$, '23514', null, 'a real one');
select throws_ok($$ select pg_temp.add('x', 'yearly', p_day => 3) $$, '23514', null, 'a month is needed');
select throws_ok($$ select pg_temp.add('x', 'every_weeks', p_every => 2) $$, '23514', null, 'a first day is needed');
select throws_ok($$ select pg_temp.add('x', 'every_days', p_every => 0, p_start => pg_temp.today()) $$, '23514', null, 'never every 0 days');
select throws_ok($$ select pg_temp.add('x', 'weekly', p_start => pg_temp.today(), p_end => pg_temp.today() - 1) $$, '23514', null,
  'it cannot end before it begins');

select pg_temp.add('Review', 'month_day', p_day => extract(day from pg_temp.today())::integer);
select pg_temp.add('Later', 'every_weeks', p_every => 2, p_start => pg_temp.today() + 3, p_id => '10000000-0000-0000-0000-000000000001');
select pg_temp.add('Over', 'weekly', p_end => pg_temp.today() - 1);
select pg_temp.add('Always', 'weekly');
select results_eq('select name from public.habit_days order by name', $$ values ('Always'), ('Review') $$, 'Today has only what is planned');
select results_eq($$ select h.name, n.day from public.next_days() n join public.habits h on h.id = n.habit_id order by h.name $$,
  $$ values ('Later', pg_temp.today() + 3), ('Over', null), ('Review', pg_temp.today()) $$, 'the next day of each');
select is((select h->>'repeats' from jsonb_array_elements(public.export_my_data()->'habits') h where h->>'name' = 'Later'),
  'every_weeks', 'the copy of your data has the plan');

-- Changing the plan changes today, as long as it is not done
select public.save_habit(p_name => 'Later', p_plant => 'olive', p_duration_minutes => 10, p_weekdays => '{1,2,3,4,5,6,7}',
  p_verification => 'check', p_required => true, p_reward_minutes => 10, p_id => '10000000-0000-0000-0000-000000000001');
select is((select count(*) from public.habit_days where name = 'Later'), 1::bigint, 'back to every day, so it is planned today');
select is((select repeats || coalesce(repeat_every::text, '') from public.habits where name = 'Later'), 'weekly', 'and the old plan is gone');

-- Days that passed while the app was closed
reset role;
update public.profiles set days_filled_through = pg_temp.today() - 8;
update public.habits set repeats = 'every_days', repeat_every = 3, starts_on = pg_temp.today() - 6 where name = 'Later';
delete from public.habit_days;
set local role authenticated;
select public.ensure_today();
select results_eq($$ select day from public.habit_days where name = 'Later' order by day $$,
  $$ values (pg_temp.today() - 6), (pg_temp.today() - 3), (pg_temp.today()) $$, 'only planned days are written down as past');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is_empty('select * from public.next_days()', 'B sees none of A''s next days');
select throws_ok($$ select public.save_habit(p_name => 'Mine', p_plant => 'olive', p_duration_minutes => 10, p_weekdays => '{1}',
  p_verification => 'check', p_required => true, p_reward_minutes => 10, p_id => '10000000-0000-0000-0000-000000000001') $$,
  'P0001', 'not_found', 'nor can B change them');
reset role;
select is((select count(*) from public.habits where user_id = '00000000-0000-0000-0000-00000000000b'), 0::bigint, 'B has nothing');

select * from finish();
rollback;
