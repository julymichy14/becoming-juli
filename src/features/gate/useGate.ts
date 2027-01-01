import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Database } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import { useChange } from '../habits/useChange';

/** What an app can ask for before it opens. The names are the ones in the database. */
export const modes = [
  { mode: 'strict', label: 'Required habits and a session' },
  { mode: 'habit_first', label: 'Required habits' },
  { mode: 'earn_your_time', label: 'A session' },
  { mode: 'specific_habits', label: 'Only habits I choose' },
  { mode: 'free', label: 'Nothing, it always opens' },
] as const;
export type Mode = (typeof modes)[number]['mode'];
const asMode = (name: string | undefined): Mode => modes.find(({ mode }) => mode === name)?.mode ?? 'strict';

export type GateData = Awaited<ReturnType<typeof fetchGate>>;

async function fetchGate() {
  const [rules, chosen, devices, profile, habits] = await Promise.all([
    supabase.from('gate_apps').select('app, mode').order('app'),
    supabase.from('gate_app_habits').select('app, habit_id').order('app'),
    supabase.from('gate_devices').select('id, name, created_at, last_used_at').order('created_at'),
    supabase.from('profiles').select('default_gate_mode').single(),
    supabase.from('habits').select('id, name, status').order('name'),
  ]);
  for (const { error } of [rules, chosen, devices, profile, habits]) if (error) throw error;
  return {
    devices: devices.data ?? [],
    habits: habits.data ?? [],
    rule: (app: string) => ({
      mode: asMode(rules.data?.find((rule) => rule.app === app)?.mode ?? profile.data?.default_gate_mode),
      habitIds: (chosen.data ?? []).filter((choice) => choice.app === app).map((choice) => choice.habit_id),
    }),
  };
}

export function useGate() {
  const { user } = useAuth();
  // Begins with "today", so a changed or deleted habit also reloads this.
  return useQuery({ queryKey: ['today', user?.id, 'gate'], queryFn: fetchGate });
}

export const useSaveRule = () =>
  useChange((rule: Database['public']['Functions']['save_gate_app']['Args']) => supabase.rpc('save_gate_app', rule));
export const useDisconnect = () => useChange((id: string) => supabase.rpc('disconnect_device', { p_id: id }));

/** Gives back the token, which can be seen only now. */
export function useConnect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { data, error } = await supabase.rpc('connect_device', { p_name: name }).single();
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['today'] }),
    gcTime: 0, // do not keep the token in memory after leaving the page
  });
}
