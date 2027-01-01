import { useQuery } from '@tanstack/react-query';
import { flowers, type PlantKind } from '../../lib/flora';
import type { Database } from '../../lib/database.types';
import { msUntilNextDay } from '../../lib/dates';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import { fetchTimer, timerCheckMs, useReloadAtEnd } from '../focus/useFocusTimer';
import { useChange } from './useChange';

type Functions = Database['public']['Functions'];
export type HabitInput = Functions['save_habit']['Args'];
export type HabitStatus = 'active' | 'paused' | 'archived';
export type Habit = Awaited<ReturnType<typeof fetchHabits>>[number];
export type HabitDay = TodayData['habits'][number];

/** The database stores plain text, so check that it names a plant we can draw. */
export const plantKind = (name: string): PlantKind => (Object.hasOwn(flowers, name) ? (name as PlantKind) : 'fern');

async function fetchHabits() {
  const { data, error } = await supabase
    .from('habits')
    .select(
      'id, name, plant, category, description, duration_minutes, weekdays, verification, required, reward_minutes, status, hold_from, hold_apps, hold_habits, hold_minutes, hold_on_breaks, repeats, repeat_week, repeat_day, repeat_month, repeat_every, starts_on, ends_on',
    )
    .order('name');
  if (error) throw error;
  return data;
}

export type TodayData = Awaited<ReturnType<typeof fetchToday>>;

/** The database decides which date it is, then we read that day. */
async function fetchToday() {
  const { data: day, error: dayError } = await supabase.rpc('ensure_today');
  if (dayError) throw dayError;
  const [habits, profile, timer] = await Promise.all([
    supabase
      .from('habit_days')
      .select(
        'habit_id, name, plant, duration_minutes, verification, required, reward_minutes, completed_at, reflection',
      )
      .eq('day', day)
      .order('name'),
    supabase.from('profiles').select('timezone').single(),
    fetchTimer(),
  ]);
  if (habits.error) throw habits.error;
  if (profile.error) throw profile.error;
  return { day, timezone: profile.data.timezone, habits: habits.data, timer };
}

// The account is part of each key, so one person's habits can never show under another's.
export function useHabits() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['habits', user?.id], queryFn: fetchHabits });
}

/** The next day of each habit that does not simply come every week. Empty when it is over. */
export function useNextDays() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['habits', user?.id, 'next'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('next_days');
      if (error) throw error;
      // The types cannot know that a day can be empty.
      return new Map((data as { habit_id: string; day: string | null }[]).map(({ habit_id, day }) => [habit_id, day]));
    },
  });
}

export function useTodaysHabits() {
  const { user } = useAuth();
  const today = useQuery({
    queryKey: ['today', user?.id],
    queryFn: fetchToday,
    // Load again just after midnight, for a screen that stays open.
    refetchInterval: ({ state: { data } }) => {
      if (!data) return false;
      const nextDay = msUntilNextDay(data.day, data.timezone, new Date());
      return data.timer ? Math.min(nextDay, timerCheckMs) : nextDay;
    },
  });
  useReloadAtEnd(today.data?.timer);
  return today;
}

export const useSaveHabit = () => useChange((habit: HabitInput) => supabase.rpc('save_habit', habit));
export const useSetHabitStatus = () =>
  useChange(({ id, status }: { id: string; status: HabitStatus }) =>
    supabase.rpc('set_habit_status', { p_id: id, p_status: status }),
  );
export const useDeleteHabit = () => useChange((id: string) => supabase.rpc('delete_habit', { p_id: id }));
export const useCompleteHabit = () =>
  useChange(({ id, day, reflection }: { id: string; day: string; reflection?: string }) =>
    supabase.rpc('complete_habit', { p_id: id, p_day: day, p_reflection: reflection }),
  );
export const useUndoCompletion = () =>
  useChange(({ id, day }: { id: string; day: string }) => supabase.rpc('undo_completion', { p_id: id, p_day: day }));
