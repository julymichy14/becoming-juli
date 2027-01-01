import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';

/** The answer of supabase/functions/check-german. minutes is null when this check could not earn. */
export type Checked = {
  correct: number;
  mistakes: { wrong: string; better: string; why: string }[];
  minutes: number | null;
};

/** What today can still earn, and what this entry earned. */
export function useGermanToday(id: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['journal', user?.id, 'german', id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('german_today', { p_entry: id }).single();
      if (error) throw error;
      // Null until the first check, which the generated type does not know.
      return { ...data, earned: data.earned as number | null };
    },
  });
}

export function useCheckGerman() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.functions.invoke<Checked | { problem: string }>('check-german', {
        body: { entry: id },
      });
      if (error || !data) throw new Error('failed');
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['journal', user?.id, 'german'] }),
  });
}
