import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { plants, type PlantKind } from '../../lib/botanicals';
import type { Database } from '../../lib/database.types';
import { msUntilNextDay } from '../../lib/dates';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';

type Functions = Database['public']['Functions'];
export type HabitInput = Functions['save_habit']['Args'];
export type HabitStatus = 'active' | 'paused' | 'archived';
export type Habit = Awaited<ReturnType<typeof fetchHabits>>[number];
export type HabitDay = Awaited<ReturnType<typeof fetchToday>>['habits'][number];

/** The database stores plain text, so check that it names a plant we can draw. */
export const plantKind = (name: string): PlantKind => (Object.hasOwn(plants, name) ? (name as PlantKind) : 'fern');

async function fetchHabits() {
  const { data, error } = await supabase
    .from('habits')
    .select(
      'id, name, plant, category, description, duration_minutes, weekdays, verification, required, reward_minutes, status',
    )
    .order('name');
  if (error) throw error;
  return data;
}

/** The database decides which date it is, then we read that day. */
async function fetchToday() {
  const { data: day, error: dayError } = await supabase.rpc('ensure_today');
  if (dayError) throw dayError;
  const [habits, profile] = await Promise.all([
    supabase
      .from('habit_days')
      .select(
        'habit_id, name, plant, duration_minutes, verification, required, reward_minutes, completed_at, reflection',
      )
      .eq('day', day)
      .order('name'),
    supabase.from('profiles').select('timezone').single(),
  ]);
  if (habits.error) throw habits.error;
  if (profile.error) throw profile.error;
  return { day, timezone: profile.data.timezone, habits: habits.data };
}

// The account is part of each key, so one person's habits can never show under another's.
export function useHabits() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['habits', user?.id], queryFn: fetchHabits });
}

export function useTodaysHabits() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id],
    queryFn: fetchToday,
    // Load again just after midnight, for a screen that stays open.
    refetchInterval: ({ state: { data } }) => (data ? msUntilNextDay(data.day, data.timezone, new Date()) : false),
  });
}

/** Every change asks the database to do it, then loads the result again. */
function useChange<Input>(change: (input: Input) => PromiseLike<{ error: { message: string } | null }>) {
  const queryClient = useQueryClient();
  const reload = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['habits'] }),
      queryClient.invalidateQueries({ queryKey: ['today'] }),
    ]);
  return useMutation({
    mutationFn: async (input: Input) => {
      const { error } = await change(input);
      if (error) throw new Error(error.message); // Supabase returns a plain object, not an Error
    },
    onSuccess: reload,
    // The screen may be out of date, which could be why it failed. Do not wait for it,
    // so the message appears at once even when the connection is bad.
    onError: () => void reload(),
  });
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

/** The database names its own errors; anything else is most likely the connection. */
export function describeChangeError(error: unknown) {
  switch (error instanceof Error && error.message) {
    case 'new_day':
      return 'A new day has begun, so that was not saved. Here is today.';
    case 'reflection_needed':
      return 'Write a few words first.';
    case 'not_found':
      return 'That habit has changed or is gone, so nothing was saved.';
    default:
      return 'That was not saved. Check your connection and try again.';
  }
}
