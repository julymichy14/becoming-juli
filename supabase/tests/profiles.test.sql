-- Run with: npm run test:db. Everything is rolled back at the end.
begin;
select plan(25);

-- Applies to every table we ever add.
select is_empty(
  $$ select relname from pg_class
     where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity $$,
  'every public table has row level security'
);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');

select results_eq(
  $$ select daily_limit_minutes, rollover_cap_minutes, default_gate_mode, timezone from public.profiles
     where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values (60, 60, 'strict', 'UTC') $$,
  'a new account gets a profile with the default settings'
);

-- Signed out
set local role anon;
select throws_ok('select user_id from public.profiles', '42501', null, 'signed out: cannot read');
select throws_ok($$ update public.profiles set timezone = 'UTC' $$, '42501', null, 'signed out: cannot edit');

-- Signed in as A
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select results_eq(
  'select user_id from public.profiles',
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid) $$,
  'A sees only their own profile'
);
select lives_ok($$ update public.profiles set timezone = 'Europe/Berlin' $$, 'A can edit without naming a row');
select results_eq('select display_name, show_verse from public.profiles', $$ values ('', false) $$,
  'no name and no verses until A asks for them');
select lives_ok($$ update public.profiles set display_name = 'Rose', show_verse = true $$, 'A can set both');
select is(public.export_my_data()->'settings'->>'display_name', 'Rose', 'and both are in the copy of A''s data');
select throws_ok($$ update public.profiles set display_name = repeat('x', 41) $$, '23514', null, 'a name has a limit');
select is_empty(
  $$ update public.profiles set display_name = 'Mine'
     where user_id = '00000000-0000-0000-0000-00000000000b' returning 1 $$,
  'A cannot name B'
);
select is_empty(
  $$ update public.profiles set timezone = 'Asia/Tokyo'
     where user_id = '00000000-0000-0000-0000-00000000000b' returning 1 $$,
  'A cannot edit B'
);
select throws_ok(
  $$ update public.profiles set user_id = '00000000-0000-0000-0000-00000000000b' $$,
  '42501', null, 'A cannot change who owns a profile'
);
select throws_ok('update public.profiles set created_at = now()', '42501', null, 'A cannot change created_at');
select throws_ok(
  $$ insert into public.profiles (user_id) values ('00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'A cannot add profiles'
);
select throws_ok('delete from public.profiles', '42501', null, 'A cannot delete profiles');
select throws_ok('select private.create_profile()', '42501', null, 'A cannot call private functions');

select throws_ok('update public.profiles set daily_limit_minutes = 5', '42501', null, 'A cannot change the limit yet');
select throws_ok('update public.profiles set default_gate_mode = ''free''', '42501', null, 'A cannot change the default rule from the browser');

-- Back to administrator
reset role;
select throws_ok($$ update public.profiles set timezone = 'Moon/Base' $$, '23514', null, 'timezone must be real');
select throws_ok('update public.profiles set daily_limit_minutes = -1', '23514', null, 'limit cannot be negative');
select throws_ok('update public.profiles set rollover_cap_minutes = 1441', '23514', null, 'cap cannot exceed a day');
select throws_ok($$ update public.profiles set default_gate_mode = 'x' $$, '23514', null, 'gate mode must be known');
select results_eq(
  $$ select timezone, daily_limit_minutes from public.profiles
     where user_id = '00000000-0000-0000-0000-00000000000b' $$,
  $$ values ('UTC', 60) $$,
  'B was not changed by anything A did'
);
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select is_empty(
  $$ select 1 from public.profiles where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  'deleting an account deletes its profile'
);

select * from finish();
rollback;
