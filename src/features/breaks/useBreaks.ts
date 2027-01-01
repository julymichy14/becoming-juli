import { useQuery } from '@tanstack/react-query';
import type { Database } from '../../lib/database.types';
import { formatDay, fromDay } from '../../lib/dates';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import { useChange } from '../habits/useChange';

export type Break = { id: string; kind: string; starts_on: string; ends_on: string };

/** Today's date, the break that is going, and the ones still to come. */
async function fetchBreaks() {
  const { data: day, error: dayError } = await supabase.rpc('ensure_today');
  if (dayError) throw dayError;
  const { data, error } = await supabase
    .from('breaks')
    .select('id, kind, starts_on, ends_on')
    .gte('ends_on', day)
    .order('starts_on');
  if (error) throw error;
  // Dates like 2026-12-31 sort as text, so they can be compared as text.
  return { day, now: data.find((b) => b.starts_on <= day), planned: data.filter((b) => b.starts_on > day) };
}

export function useBreaks() {
  const { user } = useAuth();
  // Begins with "today", so it reloads with the rest of the day. Every minute, to notice a new one.
  return useQuery({ queryKey: ['today', user?.id, 'breaks'], queryFn: fetchBreaks, refetchInterval: 60_000 });
}

export const useTakeBreak = () =>
  useChange((plan: Database['public']['Functions']['take_break']['Args']) => supabase.rpc('take_break', plan));
export const useEndBreak = () => useChange((id: string) => supabase.rpc('end_break', { p_id: id }));

export function describeBreak({ kind, starts_on, ends_on }: Break) {
  const last = formatDay(fromDay(ends_on));
  if (kind === 'rest') return `Rest day, ${last}`;
  return starts_on === ends_on ? `Vacation, ${last}` : `Vacation until ${last}`;
}
