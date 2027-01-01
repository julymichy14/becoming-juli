import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import { useChange } from '../habits/useChange';

export type Priority = { id: string; words: string; done_at: string | null };
/** A habit that holds something back right now. */
export type Hold = { habit_id: string; name: string; apps: string[]; habits: string[]; minutes: boolean };

// These keys begin with "today", so every change loads them again.

/** What matters on one day. Empty until the day is known. */
export function usePriorities(day: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'priorities', day],
    queryFn: async (): Promise<Priority[]> => {
      const { data, error } = await supabase
        .from('priorities')
        .select('id, words, done_at')
        .eq('day', day ?? '')
        .order('created_at');
      if (error) throw error;
      return data;
    },
    enabled: day !== undefined,
  });
}

export function useHolds() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'holds'],
    queryFn: async (): Promise<Hold[]> => {
      const { data, error } = await supabase.rpc('holds_now');
      if (error) throw error;
      return data;
    },
    refetchInterval: 60_000, // to notice that its time has come
  });
}

/** Only how many, for the pause page. That page also opens signed out, and then asks nothing. */
export function usePriorityCount() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['today', user?.id, 'priority-count'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('count_priorities').single();
      if (error) throw error;
      return data;
    },
    enabled: user !== null,
  });
}

export const useAddPriority = () =>
  useChange(({ id, day, words }: { id: string; day: string; words: string }) =>
    supabase.rpc('add_priority', { p_id: id, p_day: day, p_words: words }),
  );
export const useCheckPriority = () =>
  useChange(({ id, done }: { id: string; done: boolean }) =>
    supabase.rpc('check_priority', { p_id: id, p_done: done }),
  );
export const useRemovePriority = () => useChange((id: string) => supabase.rpc('remove_priority', { p_id: id }));
export const useMovePriorities = () =>
  useChange(({ ids, day }: { ids: string[]; day: string }) =>
    supabase.rpc('move_priorities', { p_ids: ids, p_day: day }),
  );

// Leaving the sheet saves it. The next page waits for that, or it would read the words from before.
let lastSave: Promise<unknown> = Promise.resolve();

export type Note = { body: string; version: string };

/** The sheet of a day, or null while it is empty. */
export function useNote(day: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['note', user?.id, day],
    queryFn: async (): Promise<Note | null> => {
      await lastSave;
      const { data, error } = await supabase.from('day_notes').select('body, version').eq('day', day).maybeSingle();
      if (error) throw error;
      return data;
    },
    // Never load it again while you write.
    staleTime: 'static',
    gcTime: 0,
  });
}

/** Saves one after the other, in the order you wrote. */
export function useSaveNote(day: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return (body: string, version: string, known: string[]) => {
    const save = lastSave.then(async () => {
      const { error } = await supabase.rpc('save_note', {
        p_day: day,
        p_body: body,
        p_version: version,
        p_known: known,
      });
      if (error) throw new Error(error.message);
      // For a page that is already showing the sheet. Otherwise there is nothing to update.
      queryClient.setQueryData<Note | null>(['note', user?.id, day], (old) =>
        old === undefined ? old : { body, version },
      );
    });
    lastSave = save.catch(() => {});
    return save;
  };
}
