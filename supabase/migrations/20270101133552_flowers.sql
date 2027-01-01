-- Phase 8: seventeen more flowers to choose from, and two optional settings.
--
-- For the flowers, only the list of allowed names changes. Every habit keeps the flower it has.
-- The app draws them in src/lib/flora.ts, and a test checks that both lists match.

alter table public.habits drop constraint habits_plant_check;
alter table public.habits add constraint habits_plant_check check (plant in (
  'olive', 'rose', 'cosmos', 'lavender', 'sunflower', 'forget_me_not', 'peony', 'lily', 'tulip', 'daisy',
  'cherry_blossom', 'hydrangea', 'orchid', 'poppy', 'jasmine', 'violet', 'eucalyptus', 'babys_breath',
  'rosemary', 'wildflowers', 'fern'
));

-- Two optional settings: the name Today greets you with, and whether it shows a Bible verse.
alter table public.profiles
  add column display_name text not null default '' check (char_length(display_name) <= 40),
  add column show_verse boolean not null default false;
grant select (display_name, show_verse), update (display_name, show_verse) on public.profiles to authenticated;

-- The same copy of your data as before, with the two new settings in it.
create or replace function public.export_my_data()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'settings', (select to_jsonb(t) from (select timezone, daily_limit_minutes, rollover_cap_minutes, default_gate_mode,
      display_name, show_verse from public.profiles) t),
    'habits', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]') from (select id, name, plant, category,
      description, duration_minutes, weekdays, verification, required, reward_minutes, status, created_at from public.habits) t),
    'habit_days', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day, t.name), '[]') from (select habit_id, day, name, plant,
      duration_minutes, verification, required, reward_minutes, completed_at, reflection from public.habit_days) t),
    'wallet_entries', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from (select id, day, kind, minutes, label
      from public.wallet_entries) t),
    'wallet_sessions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.started_at), '[]') from (select id, kind, purpose,
      apps, day, planned_minutes, used_minutes, started_at, ends_at from public.wallet_sessions) t),
    'breaks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.starts_on), '[]') from (select id, kind, starts_on, ends_on
      from public.breaks) t),
    'journal', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]') from (select id, day, prompt, body,
      created_at, updated_at from public.journal_entries) t),
    'app_rules', (select coalesce(jsonb_agg(to_jsonb(t) order by t.app), '[]') from (select a.app, a.mode,
      array(select h.habit_id from public.gate_app_habits h where h.app = a.app) as habit_ids from public.gate_apps a) t)
  )
$$;
