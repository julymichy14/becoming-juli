import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import { useChange } from '../habits/useChange';

/** `grateful` is empty only for days from before the app asked for it. */
export type ColorDay = { day: string; mood: string; note: string; grateful: string | null };

/** When it began, the newest day that may have a color, and the day that is missing. */
export function useColorToday() {
  const { user } = useAuth();
  return useQuery({
    // Begins with "today", so it loads again after every change.
    queryKey: ['today', user?.id, 'color'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('color_today');
      if (error) throw error;
      // The types cannot know it, but each of these can be empty.
      const row = data[0] as { started: string | null; latest: string; due: string | null } | undefined;
      return row ?? null;
    },
    refetchInterval: 60_000, // to notice 21:00
  });
}

export function useColorYear(year: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'color', year],
    queryFn: async (): Promise<ColorDay[]> => {
      const { data, error } = await supabase
        .from('color_days')
        .select('day, mood, note, grateful')
        .gte('day', `${year}-01-01`)
        .lte('day', `${year}-12-31`)
        .order('day', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export const useStartColor = () => useChange(() => supabase.rpc('start_color'));
export const useStopColor = () => useChange(() => supabase.rpc('stop_color'));
export const useSaveColor = () =>
  useChange(({ day, mood, note, grateful }: ColorDay & { grateful: string }) =>
    supabase.rpc('save_color', { p_day: day, p_mood: mood, p_note: note, p_grateful: grateful }),
  );
