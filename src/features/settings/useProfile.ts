import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';

const columns = 'timezone, daily_limit_minutes, rollover_cap_minutes, display_name, show_verse';

/** Row level security returns only your own row, so there is no filter to forget. */
export function useProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select(columns).single();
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
        .select(columns)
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

/** Sends only what you changed, so a change made on another device is kept. */
export function useSaveAboutYou() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (changes: { display_name?: string; show_verse?: boolean }) => {
      if (Object.values(changes).every((value) => value === undefined)) return;
      const { error } = await supabase
        .from('profiles')
        .update(changes)
        .eq('user_id', user?.id ?? '');
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });
}

/** Sends only the limits you changed, so a change made on another device is kept. */
export function useSaveLimits() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (limits: { p_daily_limit?: number; p_rollover_cap?: number }) => {
      const { error } = await supabase.rpc('save_limits', limits);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['today'] });
      return queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}
