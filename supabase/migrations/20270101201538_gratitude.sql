-- Phase 15: the evening also asks for one thing to be grateful for. It is part of the color, so everything waits for both.

-- Empty only for the days from before this.
alter table public.color_days add column grateful text check (char_length(grateful) between 1 and 200);
grant select (grateful) on public.color_days to authenticated;

-- As before, and now it needs the gratitude too. The little test that suggests a color is not stored anywhere.
drop function public.save_color(date, text, text);
create function public.save_color(p_day date, p_mood text, p_note text, p_grateful text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.fill_days(auth.uid());
  if p_day > private.color_latest(auth.uid()) then raise exception 'color_early'; end if;
  if not exists (select 1 from public.profiles where user_id = auth.uid() and color_from <= p_day)
    and not exists (select 1 from public.color_days where user_id = auth.uid() and day = p_day) then
    raise exception 'color_range';
  end if;
  if coalesce(private.tidy(p_grateful), '') = '' then raise exception 'grateful_needed'; end if;
  insert into public.color_days (user_id, day, mood, note, grateful)
    values (auth.uid(), p_day, p_mood, private.tidy(p_note), private.tidy(p_grateful))
    on conflict (user_id, day) do update set mood = excluded.mood, note = excluded.note, grateful = excluded.grateful;
end;
$$;
revoke execute on function public.save_color(date, text, text, text) from public, anon, authenticated;
grant execute on function public.save_color(date, text, text, text) to authenticated;

-- The same copy of your data as before, with what you were grateful for.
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
      description, duration_minutes, weekdays, verification, required, reward_minutes, status, created_at, hold_from, hold_apps, hold_habits,
      hold_minutes, hold_on_breaks from public.habits) t),
    'priorities', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day, t.created_at), '[]') from (select day, words, done_at,
      created_at from public.priorities) t),
    'day_notes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day), '[]') from (select day, body from public.day_notes) t),
    'habit_days', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day, t.name), '[]') from (select habit_id, day, name, plant,
      duration_minutes, verification, required, reward_minutes, completed_at, reflection from public.habit_days) t),
    'wallet_entries', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from (select id, day, kind, minutes, label
      from public.wallet_entries) t),
    'wallet_sessions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.started_at), '[]') from (select id, kind, purpose,
      apps, day, planned_minutes, used_minutes, started_at, ends_at from public.wallet_sessions) t),
    'german_checks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day), '[]') from (select entry_id, day, correct,
      mistakes, minutes from public.german_checks) t),
    'kept_days', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day, t.name), '[]') from (select day, name, plant, category,
      done from public.kept_days) t),
    'color_days', (select coalesce(jsonb_agg(to_jsonb(t) order by t.day), '[]') from (select day, mood, note, grateful
      from public.color_days) t),
    'breaks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.starts_on), '[]') from (select id, kind, starts_on, ends_on
      from public.breaks) t),
    'journal', case when public.journal_is_open() then (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]')
      from (select id, day, prompt, body, created_at, updated_at from public.journal_entries) t) end,
    'weeks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.week), '[]') from (select w.week, w.days, w.minutes_earned,
      w.minutes_spent, array(select to_jsonb(h) from (select k.name, k.plant, k.category, k.planned, k.done, k.minutes
        from public.week_habits k where k.week = w.week order by k.name) h) as habits from public.weeks w) t),
    'app_rules', (select coalesce(jsonb_agg(to_jsonb(t) order by t.app), '[]') from (select a.app, a.mode,
      array(select h.habit_id from public.gate_app_habits h where h.app = a.app) as habit_ids from public.gate_apps a) t)
  )
$$;
