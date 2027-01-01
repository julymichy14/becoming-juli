-- The mercy hour: from 23:00 to midnight every app opens, and no other rule changes.
begin;
select plan(17);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@example.test');
-- A moves to where it is now this hour
create function pg_temp.hour(wanted integer) returns void language sql security definer as $$
  update public.profiles set days_filled_through = null, timezone = (
    select 'Etc/GMT' || case when o > 0 then '-' else '+' end || abs(o)
      from (select (wanted - extract(hour from now() at time zone 'UTC')::integer + 36) % 24 - 12 as o) x)
    where user_id::text like '%0a' $$;
create function pg_temp.answer(app text) returns text language sql as $$
  select concat_ws(' ', r->>'answer', substring(r->>'page' from '(?:needs|session)=([a-z]+)'), r->>'remind_at')
    from public.gate_status(current_setting('test.token'), app) r $$;
grant execute on function pg_temp.hour(integer), pg_temp.answer(text) to authenticated;

set local role anon;
select throws_ok('select public.mercy_now()', '42501', null, 'signed out: no answer');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok($$ select private.mercy(auth.uid()) $$, '42501', null, 'the rule itself is private');
select set_config('test.token', (select token from public.connect_device('iPhone')), true);

select pg_temp.hour(22);
select public.save_habit('Read', 'fern', 20, '{1,2,3,4,5,6,7}', 'check', true, 30, gen_random_uuid(), p_is_new => true,
  p_hold_from => '00:00', p_hold_apps => '{whatsapp}');
select is(public.mercy_now(), false, '22:00 is not yet the hour');
select is(pg_temp.answer('instagram'), 'redirect habits', 'habits come first');
select is(pg_temp.answer('whatsapp'), 'redirect hold', 'a hold too');
select public.start_color();
reset role;
update public.profiles set color_from = (now() at time zone timezone)::date where user_id::text like '%0a';
set local role authenticated;
select is(pg_temp.answer('instagram'), 'redirect color', 'and the color');

select pg_temp.hour(23);
select is(public.mercy_now(), true, '23:00');
select is(pg_temp.answer(app), 'allow', app || ' opens') from unnest('{instagram,tiktok,pinterest,youtube,whatsapp}'::text[]) app;
select is(pg_temp.answer('evening'), 'allow', 'the evening reminder stays quiet');
select throws_ok($$ select public.start_session(gen_random_uuid(), 'leisure', 5, '', '{instagram}') $$, 'P0001', 'color_first',
  'the wallet keeps its rules');

select pg_temp.hour(0);
select is(public.mercy_now(), false, 'midnight ends it');
-- The date can differ after moving, so only look at whether something waits
select alike(pg_temp.answer('instagram'), 'redirect%', 'and the app waits again');
select is(pg_temp.answer('whatsapp') like 'redirect%', true, 'WhatsApp too');
select * from finish();
rollback;
