import { useQuery } from '@tanstack/react-query';
import type { PlantKind } from '../../lib/flora';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import { plantKind } from '../habits/useHabits';

export type WeekHabit = {
  habit_id: string;
  name: string;
  plant: PlantKind;
  category: string;
  planned: number;
  done: number;
  minutes: number;
};
export type Week = {
  week: string;
  can_change: boolean;
  days: number;
  minutes_earned: number;
  minutes_spent: number;
  habits: WeekHabit[];
};

/** The database decides which letters are open, and counts a week that is not over yet. */
async function fetchLetters(week?: string): Promise<Week[]> {
  const { data, error } = await supabase.rpc('letters', { p_week: week });
  if (error) throw error;
  return data.map((row) => ({
    ...row,
    // The database sends the habits of a week as one list, which it builds in the "letters" function.
    habits: (row.habits as WeekHabit[]).map((habit) => ({ ...habit, plant: plantKind(habit.plant) })),
  }));
}

/** The newest letters. With a week, only that one and the one before it, to compare. */
export function useLetters(week?: string) {
  const { user } = useAuth();
  return useQuery({
    // Begins with "today", so finishing a habit on Sunday evening changes the letter too.
    queryKey: ['today', user?.id, 'letters', week ?? 'newest'],
    queryFn: () => fetchLetters(week),
    refetchInterval: 5 * 60_000, // to notice that a new one has opened
  });
}

export const totals = ({ habits }: Week) => ({
  done: habits.reduce((sum, habit) => sum + habit.done, 0),
  planned: habits.reduce((sum, habit) => sum + habit.planned, 0),
  minutes: habits.reduce((sum, habit) => sum + habit.minutes, 0),
});
