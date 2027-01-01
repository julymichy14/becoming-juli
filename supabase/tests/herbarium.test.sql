-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(33);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', who), true) $$;
-- Two finished years ago, so no test depends on the day it runs on. 2024-03-04 is a Monday.
create function pg_temp.past(habit uuid, first date, days integer, done integer) returns void language sql security definer as $$
  insert into public.habit_days (habit_id, day, user_id, name, plant, duration_minutes, verification, required, reward_minutes, reflection)
    select h.id, first + d, h.user_id, h.name, h.plant, h.duration_minutes, h.verification, true, h.reward_minutes,
        case when d = 0 then 'Private words' end
      from public.habits h, generate_series(0, days - 1) d where h.id = habit;
  update public.habit_days set completed_at = now() where habit_id = habit and day between first and first + done - 1 $$;
grant execute on function pg_temp.become(text), pg_temp.past(uuid, date, integer, integer) to authenticated;
\set read '''00000000-0000-0000-0000-0000000000a1'''
\set walk '''00000000-0000-0000-0000-0000000000a2'''

set local role anon;
select throws_ok('select day from public.kept_days', '42501', null, 'signed out: no flowers');
select throws_ok('select * from public.bloom_year(2024)', '42501', null, 'signed out: no year');
select throws_ok('select * from public.month_totals(2024)', '42501', null, 'signed out: no months');
select throws_ok('select * from public.habit_story(gen_random_uuid())', '42501', null, 'signed out: no habit');
select throws_ok('select * from public.day_totals(2024)', '42501', null, 'signed out: no statistics');
select throws_ok('select * from public.milestones()', '42501', null, 'signed out: no milestones');

set local role authenticated;
select pg_temp.become('a');
select is_empty('select * from public.milestones()', 'nothing yet, nothing claimed');
select public.save_habit('Read', 'lavender', 25, '{1,2,3,4,5,6,7}', 'check', true, 10, :read, 'Mind', p_is_new => true);
select public.save_habit('Walk', 'cosmos', 30, '{1,2,3,4,5,6,7}', 'check', true, 10, :walk, 'Body', p_is_new => true);
select pg_temp.past(:read, '2024-03-04', 7, 5);
select pg_temp.past(:walk, '2024-03-04', 7, 7);
select is((select count(*) from public.bloom_year(2024)), 7::bigint, 'one row for each day in bloom');
select is((select jsonb_array_length(habits) from public.bloom_year(2024) where day = '2024-03-04'), 2, 'with its habits');
select is((select string_agg(h->>'name', ' ') from public.bloom_year(2024), jsonb_array_elements(habits) h where day = '2024-03-10'), 'Walk', 'and only the finished ones');
select is_empty('select * from public.bloom_year(2023)', 'another year is another page');
select is((select earned from public.month_totals(2024) where month = 3), 120, 'minutes earned in March');
select is((select count(*) from public.month_totals(2024)), 12::bigint, 'twelve months');
select results_eq(format('select planned, done, total, first_day from public.habit_story(%L) where week < now() - interval ''30 days''', :read),
  $$ values (7, 5, 5, '2024-03-04'::date) $$, 'a habit, week by week');
select results_eq($$ select kind, total, next, reached from public.milestones() $$,
  $$ values ('bloom', 12, 25, '[{"day": "2024-03-08", "number": 10}, {"day": "2024-03-04", "number": 1}]'::jsonb) $$, 'the first and the tenth bloom');

select results_eq('select planned, done from public.day_totals(2024) order by day desc limit 1', 'values (2, 1)', 'the last day: two planned, one finished');
select is((select sum(planned) from public.day_totals(2024)), 14::bigint, 'every planned habit counts');
select is_empty('select 1 from public.day_totals(extract(year from now())::integer) where day >= (now() at time zone ''UTC'')::date', 'today is not judged yet');

-- A closed journal gives away only how many pages it has
select public.save_entry('00000000-0000-0000-0000-0000000000e1', 'Secret words', '', gen_random_uuid(), '{}', true);
select public.set_journal_key('4826');
select public.close_journal();
select is((select sum(pages) from public.month_totals(extract(year from now() at time zone 'UTC')::integer)), 1::bigint, 'one page, still closed');

-- Deleting
select public.delete_habit(:read);
select is((select sum(planned) || ' ' || sum(done) from public.day_totals(2024)), '14 12', 'deleting a habit does not make a week look better');
select is((select count(*) from public.bloom_year(2024), jsonb_array_elements(habits)), 12::bigint, 'the flowers of a deleted habit stay');
select is((select count(*) from public.kept_days), 7::bigint, 'and the days it was planned');
select results_eq(format('select planned, done, total from public.habit_story(%L) where week < now() - interval ''30 days''', :read), 'values (7, 5, 5)', 'and so does its story');
select unalike((select string_agg(k::text, '') from (select day, habit_id, name, plant, category from public.kept_days) k), '%Private%', 'its reflections are gone');
select is(jsonb_array_length(public.export_my_data()->'kept_days'), 7, 'the copy holds them');
select throws_ok('delete from public.kept_days', '42501', null, 'nobody can change them');

select pg_temp.become('b');
select is_empty('select * from public.bloom_year(2024)', 'B sees none of A''s flowers');
select is_empty('select day from public.kept_days', 'nor the kept ones');
select is((select sum(earned) from public.month_totals(2024)), 0::bigint, 'nor the minutes');
select is_empty(format('select * from public.habit_story(%L)', :walk), 'nor a habit');
select is_empty('select * from public.milestones()', 'nor milestones');
select is_empty('select * from public.day_totals(2024)', 'nor statistics');

-- A rest day in the past
reset role;
insert into public.breaks (id, user_id, kind, starts_on, ends_on) values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', 'rest', '2024-03-10', '2024-03-10');
delete from public.kept_days;
set local role authenticated;
select pg_temp.become('a');
select results_eq('select planned, done from public.day_totals(2024) where day = ''2024-03-10''', 'values (1, 1)', 'on a rest day only what you did anyway counts');

select * from finish();
rollback;
