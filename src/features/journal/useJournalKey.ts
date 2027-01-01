import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';

/** Kept apart from the entries, so loading those again never asks for the key in the middle of writing. */
const lockKey = ['journal-lock'];

export async function askLock() {
  const { data, error } = await supabase.rpc('journal_lock');
  if (error) throw error;
  return data;
}

/** 'none', 'closed' or 'open'. Asked every time you come to the journal, and then only changed by what happens there. */
export function useLock() {
  return useQuery({ queryKey: lockKey, queryFn: askLock, staleTime: 'static', gcTime: 0 });
}

/** Before reading. A closed journal answers with no entries at all, which would look as if they were gone. */
export async function needOpenJournal(queryClient: QueryClient) {
  if ((await askLock()) !== 'closed') return;
  queryClient.setQueryData(lockKey, 'closed');
  throw new Error('journal_closed');
}

/** Everything you can do with the key. Each answers with the state of the lock afterwards, or why it did not open. */
export function useKeyChange<Input = void>(change: (input: Input) => Promise<string>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: (lock) => {
      if (lock === 'closed') queryClient.removeQueries({ queryKey: ['journal'] }); // forget the words on this screen too
      if (['none', 'closed', 'open'].includes(lock)) queryClient.setQueryData(lockKey, lock);
    },
  });
}

async function done(request: PromiseLike<{ error: { message: string } | null }>, lock: string) {
  const { error } = await request;
  if (error) throw new Error(error.message);
  return lock;
}

export const useOpenJournal = () =>
  useKeyChange(async (key: string) => {
    const { data, error } = await supabase.rpc('open_journal', { p_key: key });
    if (error) throw new Error(error.message);
    return data;
  });
export const useCloseJournal = () => useKeyChange(() => done(supabase.rpc('close_journal'), 'closed'));
export const useSetKey = () =>
  useKeyChange((key: string) => done(supabase.rpc('set_journal_key', { p_key: key }), 'open'));
export const useRemoveKey = () => useKeyChange(() => done(supabase.rpc('remove_journal_key'), 'none'));

/** A forgotten key: the password of the account proves that it is you. */
export function useForgottenKey() {
  const { user } = useAuth();
  return useKeyChange(async (password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: user?.email ?? '', password });
    if (error) throw new Error(error.code ?? error.message);
    return done(supabase.rpc('remove_journal_key'), 'none');
  });
}
