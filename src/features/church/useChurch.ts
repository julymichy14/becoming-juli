import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import { useChange } from '../habits/useChange';

/** The types cannot know that these are empty when no church time is going. */
type Church = { until: string | null; undo_until: string | null; late: boolean };

export function useChurch() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'church'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('church_now');
      if (error) throw error;
      const now: Church = data[0] ?? { until: null, undo_until: null, late: false };
      return now;
    },
    refetchInterval: 60_000, // to notice 18:00
  });
}

export const useStartChurch = () => useChange(() => supabase.rpc('start_church'));
export const useUndoChurch = () => useChange(() => supabase.rpc('undo_church'));
