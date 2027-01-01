-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(53);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'UTC')::date $$;
-- A person, on a device, who typed the password some minutes ago.
create function pg_temp.become(who text, device text, minutes_ago integer default 60) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', '00000000-0000-0000-0000-00000000000' || who,
    'role', 'authenticated', 'session_id', device, 'amr', jsonb_build_array(jsonb_build_object('method', 'password',
    'timestamp', extract(epoch from now() - make_interval(mins => minutes_ago))::bigint)))::text, true) $$;
create function pg_temp.time_passes(minutes integer) returns void language sql security definer as $$
  update public.journal_keys set open_until = open_until - make_interval(mins => minutes),
    wait_until = wait_until - make_interval(mins => minutes) $$;
create function pg_temp.earned() returns integer language sql as $$
  select coalesce(sum(minutes), 0)::integer from public.wallet_entries where label = 'German' $$;
-- As the check-german function would.
create function pg_temp.pay(entry uuid, correct integer, mistakes integer) returns integer language sql security definer as $$
  select public.pay_german('00000000-0000-0000-0000-00000000000a', entry, correct, mistakes) $$;
grant execute on function pg_temp.today(), pg_temp.become(text, text, integer), pg_temp.time_passes(integer), pg_temp.earned(),
  pg_temp.pay(uuid, integer, integer) to authenticated;
\set e1 '''00000000-0000-0000-0000-0000000000e1'''
\set e2 '''00000000-0000-0000-0000-0000000000e2'''
\set e3 '''00000000-0000-0000-0000-0000000000e3'''
\set v1 '''00000000-0000-0000-0000-0000000000d1'''
\set v2 '''00000000-0000-0000-0000-0000000000d2'''

set local role anon;
select throws_ok('select public.open_journal(''1234'')', '42501', null, 'signed out: cannot try a key');
select throws_ok('select public.journal_lock()', '42501', null, 'signed out: cannot ask about the lock');
select throws_ok('select public.remove_journal_key()', '42501', null, 'signed out: cannot take a key off');

set local role authenticated;
select pg_temp.become('a', 'phone');
select is(public.journal_lock(), 'none', 'there is no key at first');

-- Minutes for German. Only the check-german function may pay.
select public.save_entry(:e1, 'Ein Satz.', '', :v1, '{}', true);
select public.save_entry(:e2, 'Noch ein Satz.', '', :v2, '{}', true);
select is(pg_temp.earned(), 0, 'writing alone earns nothing');
select throws_ok(format($$ select public.pay_german('00000000-0000-0000-0000-00000000000a', %L, 9, 0) $$, :e1), '42501', null,
  'nobody can pay themselves');
select results_eq(format('select entries_left, minutes_left, earned from public.german_today(%L)', :e1),
  'values (2, 10, null::integer)', 'two entries and ten minutes a day');
select is(pg_temp.pay(:e1, 6, 2), 4, 'six correct sentences and two mistakes earn four minutes');
select is(pg_temp.pay(:e1, 9, 0), null, 'the first check decides');
select is(pg_temp.pay(:e2, 9, 0), 6, 'no more than ten minutes a day');
select is(pg_temp.earned(), 10, 'and that is what the wallet has');
select is((select balance from public.wallet_today()), 10, 'to spend');
select results_eq(format('select entries_left, minutes_left, earned from public.german_today(%L)', :e1),
  'values (0, 0, 4)', 'the page knows all of it');
select public.save_entry(:e3, 'Ein dritter Satz.', '', :v1, '{}', true);
select is(pg_temp.pay(:e3, 9, 0), null, 'a third entry earns nothing');
select public.delete_entry(:e2);
select is(pg_temp.pay(:e3, 9, 0), null, 'deleting one does not make room for it');
select is(pg_temp.earned(), 10, 'and never costs minutes');
reset role;
delete from public.wallet_entries;
delete from public.german_checks;
set local role authenticated;
select is(pg_temp.pay(:e3, 1, 5), 0, 'more mistakes than sentences: zero, never less');
select is((select entries_left from public.german_today(:e3)), 2, 'and it does not use up one of the two');
select is(pg_temp.pay(:e2, 9, 0), null, 'an entry that is gone earns nothing');
select public.delete_entry(:e3);
reset role;
update public.journal_entries set day = day - 1;
set local role authenticated;
select is(pg_temp.pay(:e1, 9, 0), null, 'an older entry earns nothing');

-- The key
select throws_ok('select public.set_journal_key(''123'')', 'P0001', 'key_format', 'three numbers are too few');
select throws_ok('select public.set_journal_key(''abcd'')', 'P0001', 'key_format', 'only numbers');
select throws_ok('select public.set_journal_key(null)', 'P0001', 'key_format', 'and not nothing');
select public.set_journal_key('2468');
select throws_ok('select * from public.journal_keys', '42501', null, 'the key cannot be read, not even scrambled');
select is(public.journal_lock(), 'open', 'who sets the key is already inside');
select is((select count(*) from public.journal_entries), 1::bigint, 'and can read');
select public.close_journal();
select is(public.journal_lock(), 'closed', 'it can be closed');
select is_empty('select 1 from public.journal_entries', 'closed: the database gives out no entries');
select is(public.export_my_data()->'journal', 'null'::jsonb, 'closed: nor a copy of them');
select isnt(public.export_my_data()->'habits', 'null'::jsonb, 'the rest of the copy is there');
select throws_ok(format('select public.delete_entry(%L)', :e1), 'P0001', 'journal_closed', 'closed: nothing can be deleted');
select throws_ok('select public.set_journal_key(''9999'')', 'P0001', 'journal_closed', 'closed: the key cannot be replaced');
select throws_ok('select public.remove_journal_key()', 'P0001', 'journal_closed', 'nor taken off');
select lives_ok(format($$ select public.save_entry(%L, 'Words written while it closed', '', %L, array[%L]::uuid[], false) $$, :e1, :v2, :v1),
  'but words you were writing are still saved');

select is(public.open_journal('0000'), 'wrong', 'a wrong key');
select is(public.open_journal(null), 'wrong', 'no key');
select is_empty('select 1 from public.journal_entries', 'opens nothing');
select is(public.open_journal('2468'), 'open', 'the right key');
select is((select count(*) from public.journal_entries), 1::bigint, 'opens it');
select pg_temp.become('a', 'mac');
select is(public.journal_lock(), 'closed', 'only on this device');
select pg_temp.become('a', 'phone');
select pg_temp.time_passes(9);
select is(public.journal_lock(), 'open', 'using it');
select pg_temp.time_passes(9);
select is(public.journal_lock(), 'open', 'keeps it open');
select pg_temp.time_passes(10);
select is(public.journal_lock(), 'closed', 'after ten quiet minutes it closes');

-- Guessing
select public.open_journal('000' || i) from generate_series(1, 4) i;
select is(public.open_journal('0005'), 'wait', 'five wrong tries: wait');
select is(public.open_journal('2468'), 'wait', 'then even the right key waits');
select pg_temp.time_passes(6);
select is(public.open_journal('2468'), 'open', 'and opens it later');
select public.close_journal();

-- B
select pg_temp.become('b', 'other', 0);
select is(public.open_journal('0000'), 'open', 'B has no key');
select public.remove_journal_key();
select is_empty('select 1 from public.journal_entries', 'and sees nothing of A''s');
select is_empty('select 1 from public.german_checks', 'not even the checks');

-- A forgotten key
select pg_temp.become('a', 'phone');
select is(public.journal_lock(), 'closed', 'B did not take off A''s key');
select pg_temp.become('a', 'phone', 6);
select throws_ok('select public.remove_journal_key()', 'P0001', 'journal_closed', 'a password typed too long ago does not help');
select pg_temp.become('a', 'phone', 1);
select public.remove_journal_key();
select is(public.journal_lock(), 'none', 'one typed just now takes the key off');
select is((select count(*) from public.journal_entries), 1::bigint, 'and every entry is still there');

select * from finish();
rollback;
