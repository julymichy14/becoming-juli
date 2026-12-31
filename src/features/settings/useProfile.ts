import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';

/** Row level security returns only your own row, so there is no filter to forget. */
export function useProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('timezone').single();
      if (error) throw error;
      return data;
    },
  });
}

export function useSetTimezone() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (timezone: string) => {
      const { data, error } = await supabase
        .from('profiles')
        .update({ timezone })
        .eq('user_id', user?.id ?? '')
        .select('timezone')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(['profile', user?.id], profile);
      void queryClient.invalidateQueries({ queryKey: ['today'] }); // it may now be a different date
    },
  });
}
