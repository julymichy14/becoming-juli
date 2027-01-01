import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import { useChange } from '../habits/useChange';
import type { TodayData } from '../habits/useHabits';

/** While a timer is going, look this often whether another device changed it. */
export const timerCheckMs = 5_000;

export type FocusTimer = NonNullable<Awaited<ReturnType<typeof fetchTimer>>>;

/** The one timer that is going, on any device. */
export async function fetchTimer() {
  // Taken before asking, so a slow reply cannot add time.
  const askedAt = Date.now();
  const { data, error } = await supabase.rpc('current_timer');
  if (error) throw error;
  const timer = data[0];
  if (!timer) return null;
  const msLeft = timer.seconds_left * 1000;
  return {
    habitId: timer.habit_id,
    day: timer.day,
    name: timer.name,
    targetMs: timer.target_minutes * 60_000,
    msLeft,
    /** When it ends by this device's own clock, or null while paused. */
    endsAt: timer.running ? askedAt + msLeft : null,
  };
}

/** One habit on one day, with its timer if that is the one going. */
async function fetchFocus(habitId: string, day: string) {
  // First, so a timer that ended while the app was closed is already counted.
  const { data: today, error: todayError } = await supabase.rpc('ensure_today');
  if (todayError) throw todayError;
  const [habit, timer] = await Promise.all([
    supabase
      .from('habit_days')
      .select('name, plant, duration_minutes, verification, completed_at')
      .eq('habit_id', habitId)
      .eq('day', day)
      .maybeSingle(),
    fetchTimer(),
  ]);
  if (habit.error) throw habit.error;
  return { today, habit: habit.data, timer: timer?.habitId === habitId && timer.day === day ? timer : null };
}

export function useFocus(habitId: string, day: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const focus = useQuery({
    // Begins with "today", so every change to today's habits also reloads this.
    queryKey: ['today', user?.id, 'focus', habitId, day],
    queryFn: () => fetchFocus(habitId, day),
    refetchInterval: ({ state: { data } }) => (data?.timer ? timerCheckMs : false),
    // Coming from Today, start with what it already knew. This also works offline.
    placeholderData: () => {
      const cached = queryClient.getQueryData<TodayData>(['today', user?.id]);
      const habit = cached?.habits.find((h) => h.habit_id === habitId);
      if (!cached || !habit || cached.day !== day) return undefined;
      const { timer } = cached;
      return { today: cached.day, habit, timer: timer?.habitId === habitId && timer.day === day ? timer : null };
    },
  });
  useReloadAtEnd(focus.data?.timer);
  return focus;
}

/** When the time is up, ask the database, which then marks the habit done. Keeps asking until it answers. */
export function useReloadAtEnd(timer: Pick<FocusTimer, 'endsAt'> | null | undefined) {
  const queryClient = useQueryClient();
  const endsAt = timer?.endsAt;
  useEffect(() => {
    if (!endsAt) return;
    let wait: ReturnType<typeof setTimeout>;
    const reload = () => {
      void queryClient.invalidateQueries({ queryKey: ['today'] }, { cancelRefetch: false });
      wait = setTimeout(reload, 5000);
    };
    wait = setTimeout(reload, Math.max(0, endsAt - Date.now()) + 300);
    return () => clearTimeout(wait);
  }, [endsAt, queryClient]);
}

/** Milliseconds left, refreshed while running. Worked out from the end time, so it cannot drift. */
export function useMsLeft({ endsAt, msLeft }: Pick<FocusTimer, 'endsAt' | 'msLeft'>) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const refresh = () => setNow(Date.now());
    refresh();
    const tick = setInterval(refresh, 250);
    // The phone stops ticking in the background, so catch up at once on return.
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [endsAt]);
  return endsAt ? Math.min(msLeft, Math.max(0, endsAt - now)) : msLeft;
}

type Target = { id: string; day: string };
export const useStartTimer = () =>
  useChange(({ id, day }: Target) => supabase.rpc('start_timer', { p_id: id, p_day: day }));
export const usePauseTimer = () =>
  useChange(({ id, day }: Target) => supabase.rpc('pause_timer', { p_id: id, p_day: day }));
export const useResumeTimer = () =>
  useChange(({ id, day }: Target) => supabase.rpc('resume_timer', { p_id: id, p_day: day }));
export const useStopTimer = () =>
  useChange(({ id, day }: Target) => supabase.rpc('stop_timer', { p_id: id, p_day: day }));
