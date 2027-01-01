import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Database } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import { needOpenJournal } from './useJournalKey';

export type Entry = { id: string; day: string; prompt: string; body: string; version: string };
const columns = 'id, day, prompt, body, version';

/** The newest entries. Asks for one more than it shows, to know whether there are older ones. */
export function useEntries(count: number) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['journal', user?.id, 'list', count],
    queryFn: async () => {
      await needOpenJournal(queryClient);
      const { data, error } = await supabase
        .from('journal_entries')
        .select(columns)
        .order('created_at', { ascending: false })
        .limit(count + 1);
      if (error) throw error;
      return { entries: data.slice(0, count), hasOlder: data.length > count };
    },
    placeholderData: keepPreviousData,
  });
}

/** One entry, or null if it is gone. */
export function useEntry(id: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['journal', user?.id, 'entry', id],
    queryFn: async () => {
      await needOpenJournal(queryClient);
      const { data, error } = await supabase.from('journal_entries').select(columns).eq('id', id).maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: id !== 'new',
    // Never load it again while you write: if it was deleted elsewhere, your words would go with it.
    staleTime: 'static',
    gcTime: 0,
  });
}

export function useSaveEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entry: Database['public']['Functions']['save_entry']['Args']) => {
      const { error } = await supabase.rpc('save_entry', entry);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['journal'], refetchType: 'none' }),
  });
}

export function useDeleteEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('delete_entry', { p_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['journal'], refetchType: 'none' }),
  });
}
