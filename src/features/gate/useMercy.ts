import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';

/** From 23:00 to midnight every app opens. The database knows the time where you live. */
export function useMercy() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'mercy'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('mercy_now');
      if (error) throw error;
      return data === true;
    },
    refetchInterval: 60_000,
  });
}
