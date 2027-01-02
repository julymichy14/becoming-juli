import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

/** The habits an app is waiting for. The code in the link is the permission, so this also works signed out. */
export function useOpenHabits(code: string) {
  return useQuery({
    queryKey: ['today', 'open-habits', code], // begins with "today", so finishing a habit loads it again
    queryFn: async () => {
      const { data, error } = await supabase.rpc('open_habits', { p_code: code });
      if (error) throw error;
      return data.map(({ name }) => name);
    },
    enabled: /^[0-9a-f]{64}$/.test(code),
  });
}
