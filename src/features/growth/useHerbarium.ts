import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import { plantKind } from '../habits/useHabits';
import { addMonths, type Bloom, type BloomDay } from './blooms';

// Every key begins with "today", so finishing a habit also changes these pages.

/** Every day of a year on which something bloomed. Months and habits are counted from this one answer. */
export function useBloomYear(year: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'blooms', year],
    queryFn: async (): Promise<BloomDay[]> => {
      const { data, error } = await supabase.rpc('bloom_year', { p_year: Number(year) });
      if (error) throw error;
      return data.map(({ day, habits }) => ({
        day,
        // The database builds this list in the "bloom_year" function.
        habits: (habits as Bloom[]).map((habit) => ({ ...habit, plant: plantKind(habit.plant) })),
      }));
    },
  });
}

/** Minutes and journal pages for each of the twelve months. */
export function useMonthTotals(year: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'months', year],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('month_totals', { p_year: Number(year) });
      if (error) throw error;
      return data;
    },
  });
}

/** Planned and finished habits of every day that is over, for the statistics. */
export function useDayTotals(year: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'days', year],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('day_totals', { p_year: Number(year) });
      if (error) throw error;
      return data;
    },
  });
}

/** What you wrote when you finished a habit, and your breaks, in one month. */
export function useMonthNotes(month: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'month', month],
    queryFn: async () => {
      const first = `${month}-01`;
      const next = `${addMonths(month, 1)}-01`;
      const [words, breaks] = await Promise.all([
        supabase
          .from('habit_days')
          .select('habit_id, day, name, reflection')
          .gte('day', first)
          .lt('day', next)
          .not('reflection', 'is', null)
          .order('day'),
        supabase.from('breaks').select('kind, starts_on, ends_on').lt('starts_on', next).gte('ends_on', first),
      ]);
      if (words.error) throw words.error;
      if (breaks.error) throw breaks.error;
      return { words: words.data, breaks: breaks.data };
    },
  });
}

export function useHabitStory(id: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'story', id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('habit_story', { p_habit: id });
      if (error) throw error;
      return data;
    },
  });
}

export type Milestone = {
  kind: string;
  total: number;
  next: number | null;
  reached: { number: number; day: string }[];
};

export function useMilestones() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'milestones'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('milestones');
      if (error) throw error;
      return data as Milestone[];
    },
  });
}
