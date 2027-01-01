-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(49);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'UTC')::date $$;
-- In the mercy hour every app opens, so then A and B live one hour behind, where it is the same date.
update public.profiles set timezone = case when extract(hour from now() at time zone 'UTC') = 23 then 'Etc/GMT+1' else 'UTC' end
  where user_id::text like '00000000-0000-0000-0000-00000000000_';
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', who), true) $$;
create function pg_temp.answer(app text) returns text language sql as $$
  select concat_ws(' ', r->>'answer', substring(r->>'page' from 'needs=([a-z]+)'))
    from public.gate_status(current_setting('test.token'), app) r $$;
create function pg_temp.required_left() returns integer language sql as $$ select required_left from public.wallet_today() $$;
-- As if the last visit was some days ago.
create function pg_temp.sleep(days integer) returns void language sql security definer as $$
  update public.profiles set days_filled_through = days_filled_through - days where user_id::text like '%0a';
  delete from public.habit_days where user_id::text like '%0a';
  update public.breaks set starts_on = starts_on - days, ends_on = ends_on - days where user_id::text like '%0a' $$;
grant execute on function pg_temp.today(), pg_temp.become(text), pg_temp.answer(text), pg_temp.required_left(),
  pg_temp.sleep(integer) to authenticated;

\set walk '''00000000-0000-0000-0000-0000000000a1'''
\set b1 '''00000000-0000-0000-0000-0000000000b1'''
\set b2 '''00000000-0000-0000-0000-0000000000b2'''
\set b3 '''00000000-0000-0000-0000-0000000000b3'''
\set v1 '''00000000-0000-0000-0000-0000000000d1'''
\set v2 '''00000000-0000-0000-0000-0000000000d2'''
\set v3 '''00000000-0000-0000-0000-0000000000d3'''
\set v4 '''00000000-0000-0000-0000-0000000000d4'''
\set e1 '''00000000-0000-0000-0000-0000000000e1'''
\set e2 '''00000000-0000-0000-0000-0000000000e2'''

set local role anon;
select throws_ok('select id from public.breaks', '42501', null, 'signed out: cannot read breaks');
select throws_ok('select id from public.journal_entries', '42501', null, 'signed out: cannot read the journal');
select throws_ok($$ select public.save_entry(gen_random_uuid(), 'x', '', gen_random_uuid(), '{}', true) $$, '42501', null, 'signed out: cannot write');
select throws_ok('select public.export_my_data()', '42501', null, 'signed out: cannot export');
select throws_ok('select public.take_break(gen_random_uuid(), ''rest'', now()::date, now()::date)', '42501', null, 'signed out: no breaks');

set local role authenticated;
select pg_temp.become('a');
select public.save_habit('Walk', 'fern', 20, '{1,2,3,4,5,6,7}', 'check', true, 10, :walk, p_is_new => true);
select public.save_gate_app('whatsapp', 'specific_habits', array[:walk]::uuid[]);
select set_config('test.token', (select token from public.connect_device('iPhone')), true);
select is(pg_temp.answer('whatsapp'), 'redirect habit', 'a normal day: the habit comes first');

-- A rest day
select public.take_break(:b1, 'rest', pg_temp.today(), pg_temp.today());
select public.take_break(:b1, 'rest', pg_temp.today(), pg_temp.today());
select is((select count(*) from public.breaks), 1::bigint, 'sent twice, planned once');
select is(pg_temp.required_left(), 0, 'rest: no habit is required');
select is((select count(*) from public.habit_days), 1::bigint, 'but it is still there to do');
select is(pg_temp.answer('whatsapp'), 'allow', 'rest: an app that waits for a habit opens');
select is(pg_temp.answer('instagram'), 'redirect session', 'rest: Instagram still needs a session');
select throws_ok(format($$ select public.take_break(%L, 'vacation', pg_temp.today(), pg_temp.today() + 3) $$, :b2), 'P0001', 'break_overlap', 'one break at a time');
select public.end_break(:b1);
select is(pg_temp.required_left(), 1, 'taking the rest day back makes the habit required again');
select is_empty('select 1 from public.breaks', 'and leaves nothing behind');

-- After traveling west, today may already be written down as past
reset role;
update public.profiles set days_filled_through = pg_temp.today() where user_id::text like '%0a';
set local role authenticated;
select public.take_break(:b1, 'rest', pg_temp.today(), pg_temp.today());
select is(pg_temp.required_left(), 0, 'a rest day works then too');
select public.end_break(:b1);
select is(pg_temp.required_left(), 1, 'and so does taking it back');
reset role;
update public.profiles set days_filled_through = pg_temp.today() - 1 where user_id::text like '%0a';
set local role authenticated;

-- Dates
select throws_ok(format($$ select public.take_break(%L, 'rest', pg_temp.today() - 1, pg_temp.today() - 1) $$, :b1), 'P0001', 'break_past', 'yesterday cannot become a rest day');
select throws_ok(format($$ select public.take_break(%L, 'vacation', pg_temp.today() + 2, pg_temp.today()) $$, :b1), 'P0001', 'break_dates', 'the end comes after the start');
select throws_ok(format($$ select public.take_break(%L, 'rest', pg_temp.today(), pg_temp.today() + 1) $$, :b1), '23514', null, 'a rest day is one day');
select throws_ok(format($$ select public.take_break(%L, 'nap', pg_temp.today(), pg_temp.today()) $$, :b1), '23514', null, 'only the two kinds');
select throws_ok(format($$ insert into public.breaks values (%L, auth.uid(), 'rest', now(), now()) $$, :b1), '42501', null, 'only through the function');
select public.take_break(:b1, 'vacation', pg_temp.today() + 1, pg_temp.today() + 3);
select is(pg_temp.required_left(), 1, 'a break that starts tomorrow changes nothing today');
select public.end_break(:b1);

-- A vacation that began three days ago, seen only now
select public.take_break(:b2, 'vacation', pg_temp.today(), pg_temp.today() + 5);
select is(pg_temp.answer('instagram'), 'allow', 'vacation: every app opens');
select pg_temp.sleep(3);
select public.ensure_today();
select results_eq('select day, required from public.habit_days order by day',
  $$ select pg_temp.today() - n, false from generate_series(3, 0, -1) n $$, 'days away were never required');
select public.end_break(:b2);
select results_eq('select starts_on, ends_on from public.breaks',
  $$ values (pg_temp.today() - 3, pg_temp.today() - 1) $$, 'ending it keeps the days that passed');
select is(pg_temp.required_left(), 1, 'and today is a normal day again');
select is(pg_temp.answer('instagram'), 'redirect habits', 'with its rules');
select public.end_break(:b2);
select is((select count(*) from public.breaks), 1::bigint, 'a past break cannot be removed');
select public.take_break(:b3, 'rest', pg_temp.today() + 1, pg_temp.today() + 1);

-- The journal
select public.save_entry(:e1, '  First words  ', 'A prompt', :v1, '{}', true);
select results_eq('select day, prompt, body from public.journal_entries',
  $$ values (pg_temp.today(), 'A prompt', 'First words') $$, 'an entry is saved for today');
select lives_ok(format($$ select public.save_entry(%L, 'More words', '', %L, array[%L]::uuid[], true) $$, :e1, :v2, :v1),
  'after a lost reply, the same device can go on');
select is((select body from public.journal_entries), 'More words', 'and its newest words are kept');
select throws_ok(format($$ select public.save_entry(%L, ' ', '', %L, '{}', true) $$, :e2, :v1), '23514', null, 'an empty entry is refused');
select public.save_entry(:e1, 'Better words', '', :v3, array[:v2]::uuid[], false);
select throws_ok(format($$ select public.save_entry(%L, 'Old screen', '', %L, array[%L, %L]::uuid[], false) $$, :e1, :v4, :v1, :v2),
  'P0001', 'entry_changed', 'an old screen cannot overwrite it');
select throws_ok(format($$ select public.save_entry(%L, 'Old screen', '', %L, null, true) $$, :e1, :v4),
  'P0001', 'entry_changed', 'nor can one that knows no version');
select is((select body from public.journal_entries), 'Better words', 'nothing was overwritten');
select throws_ok(format($$ select public.save_entry(%L, 'Words', '', %L, '{}', false) $$, :e2, :v4), 'P0001', 'entry_gone', 'a deleted entry does not quietly come back');
select throws_ok('update public.journal_entries set body = ''x''', '42501', null, 'only through the function');

-- The copy
select is(public.export_my_data()->'journal'->0->>'body', 'Better words', 'the copy holds the journal');
select is(jsonb_array_length(public.export_my_data()->'habit_days'), 4, 'and every day');
select is((select array_agg(k order by k) from jsonb_object_keys(public.export_my_data()) k),
  '{app_rules,breaks,color_days,day_notes,exported_at,german_checks,habit_days,habits,journal,kept_days,priorities,settings,wallet_entries,wallet_sessions,weeks}', 'and the rest');
select unalike(public.export_my_data()::text, '%token%', 'but no tokens');

-- B
select pg_temp.become('b');
select is_empty('select 1 from public.breaks', 'B sees none of A''s breaks');
select is_empty('select 1 from public.journal_entries', 'B sees none of A''s journal');
select is(jsonb_array_length(public.export_my_data()->'journal'), 0, 'not in a copy either');
select is(jsonb_array_length(public.export_my_data()->'habits'), 0, 'nor any habit');
select public.delete_entry(:e1);
select public.end_break(:b3);
select throws_ok(format($$ select public.save_entry(%L, 'Mine now', '', %L, '{}', true) $$, :e1, :v4), '23505', null, 'B cannot write over A''s entry');
select pg_temp.become('a');
select is((select body from public.journal_entries), 'Better words', 'A''s entry is untouched');
select is((select count(*) from public.breaks), 2::bigint, 'and so are the breaks');
select public.delete_entry(:e1);
select is_empty('select 1 from public.journal_entries', 'A can delete it');

select * from finish();
rollback;
