import { useQuery } from '@tanstack/react-query';
import type { Database } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import { timerCheckMs, useReloadAtEnd } from '../focus/useFocusTimer';
import { useChange } from '../habits/useChange';

export type WalletData = Awaited<ReturnType<typeof fetchWallet>>;
export type Session = NonNullable<WalletData['session']>;
export type Entry = WalletData['entries'][number];

/** The session that is going, on any device. */
async function fetchSession() {
  // Taken before asking, so a slow reply cannot add time.
  const askedAt = Date.now();
  const { data, error } = await supabase.rpc('current_session');
  if (error) throw error;
  const session = data[0];
  if (!session) return null;
  const msLeft = session.seconds_left * 1000;
  return {
    id: session.id,
    isCreator: session.kind === 'creator',
    purpose: session.purpose,
    apps: session.apps,
    msLeft,
    endsAt: askedAt + msLeft,
  };
}

async function fetchWallet() {
  // First, so a new day has begun and a timer that ended has paid.
  const { data: day, error: todayError } = await supabase.rpc('ensure_today');
  if (todayError) throw todayError;
  const [wallet, session, entries, creations] = await Promise.all([
    supabase.rpc('wallet_today').single(),
    fetchSession(),
    supabase
      .from('wallet_entries')
      .select('id, day, kind, minutes, label')
      .order('id', { ascending: false })
      .limit(200),
    supabase
      .from('wallet_sessions')
      .select('id, day, purpose, used_minutes')
      .eq('kind', 'creator')
      .order('started_at', { ascending: false })
      .limit(10),
  ]);
  if (wallet.error) throw wallet.error;
  if (entries.error) throw entries.error;
  if (creations.error) throw creations.error;
  // The types cannot know it, but "held" is empty unless My Year in Color or a habit is waiting.
  const held = wallet.data.held as number | null;
  const held_by = wallet.data.held_by as string | null; // the habit, or empty for My Year in Color
  return { ...wallet.data, held, held_by, day, session, entries: entries.data, creations: creations.data };
}

export function useWallet() {
  const { user } = useAuth();
  const wallet = useQuery({
    // Begins with "today", so finishing a habit also reloads this.
    queryKey: ['today', user?.id, 'wallet'],
    queryFn: fetchWallet,
    // Notice another device, and a new day.
    refetchInterval: ({ state: { data } }) => (data?.session ? timerCheckMs : 60_000),
  });
  useReloadAtEnd(wallet.data?.session);
  return wallet;
}

export const useStartSession = () =>
  useChange((session: Database['public']['Functions']['start_session']['Args']) =>
    supabase.rpc('start_session', session),
  );
export const useEndSession = () => useChange((id: string) => supabase.rpc('end_session', { p_id: id }));
