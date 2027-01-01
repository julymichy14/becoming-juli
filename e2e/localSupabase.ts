import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { checkEntry } from '../supabase/functions/check-german/german.ts';

type Status = { API_URL: string; PUBLISHABLE_KEY: string; SECRET_KEY: string; MAILPIT_URL: string };

const status = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
) as Status;

// These tests create and delete accounts, so refuse to run against anything but this computer.
if (!['127.0.0.1', 'localhost'].includes(new URL(status.API_URL).hostname)) {
  throw new Error(`Browser tests only run against local Supabase, not ${status.API_URL}`);
}

export const mailUrl = status.MAILPIT_URL;
export const password = 'correct horse battery';
const admin = createClient(status.API_URL, status.SECRET_KEY, { auth: { persistSession: false } });

/** Creates a fresh account, replacing one left over from an earlier run. */
export async function createAccount(email: string) {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const old = data.users.find((user) => user.email === email);
  if (old) await admin.auth.admin.deleteUser(old.id);
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
}

/** Time passes: the running timer of this account now ends in a few seconds, or already has. */
export async function endTimerIn(email: string, seconds: number) {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.email === email);
  const { data: changed, error } = await admin
    .from('focus_timers')
    .update({ ends_at: new Date(Date.now() + seconds * 1000).toISOString() })
    .eq('user_id', user?.id ?? '')
    .select('habit_id');
  if (error) throw error;
  if (changed.length !== 1) throw new Error('There was no running timer to change');
}

/** Time passes: the session of this account now ends in a few seconds. */
export async function endSessionIn(email: string, seconds: number) {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.email === email);
  const { data: changed, error } = await admin
    .from('wallet_sessions')
    .update({ ends_at: new Date(Date.now() + seconds * 1000).toISOString() })
    .eq('user_id', user?.id ?? '')
    .gt('ends_at', new Date().toISOString())
    .select('id');
  if (error) throw error;
  if (changed.length !== 1) throw new Error('There was no session to change');
}

type GateAnswer = { answer: string; page?: string; remind_at?: string; problem?: string };

/** Asks exactly the way the iPhone shortcut does: no account, only the token. */
export async function askGate(token: string, app: string) {
  const reply = await fetch(`${status.API_URL}/rest/v1/rpc/gate_status`, {
    method: 'POST',
    headers: { apikey: status.PUBLISHABLE_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ p_token: token, p_app: app }),
  });
  return (await reply.json()) as GateAnswer;
}

/** The Monday of some weeks ago, like "2026-12-28". */
export function mondayAgo(weeks: number) {
  const day = new Date();
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7) - 7 * weeks);
  return day.toISOString().slice(0, 10);
}

/** Time passed: this habit was planned on the first `planned` days of a past week, and done on the first `done`. */
export async function addPastWeek(email: string, habitName: string, weeksAgo: number, planned: number, done: number) {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.email === email);
  const { data: habit, error } = await admin
    .from('habits')
    .select('id, user_id, name, plant, duration_minutes, verification, required, reward_minutes')
    .eq('user_id', user?.id ?? '')
    .eq('name', habitName)
    .single();
  if (error) throw error;
  const { id, ...copied } = habit;
  const monday = Date.parse(mondayAgo(weeksAgo));
  const days = Array.from({ length: planned }, (_, i) => ({
    ...copied,
    habit_id: id,
    day: new Date(monday + i * 86_400_000).toISOString().slice(0, 10),
    completed_at: i < done ? new Date().toISOString() : null,
  }));
  const { error: addError } = await admin.from('habit_days').insert(days);
  if (addError) throw addError;
}

/**
 * Runs the check-german function here, against the local database. LanguageTool is played by a rule that
 * knows one mistake, so tests never send anything to it.
 */
export async function checkGermanHere(entry: string, headers: Record<string, string>) {
  const real = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (!String(input).includes('languagetool')) return real(input, init);
    const text = (init?.body as URLSearchParams).get('text') ?? '';
    return Response.json({
      language: { code: 'de-DE' },
      sentenceRanges: [...text.matchAll(/[^.]+\./g)].map((found) => [found.index, found.index + found[0].length]),
      matches: [...text.matchAll(/Der Frau/g)].map((found) => ({
        offset: found.index,
        length: 8,
        message: 'Der Artikel passt nicht.',
        replacements: [{ value: 'Die Frau' }],
        rule: { id: 'DE_AGREEMENT', issueType: 'uncategorized', category: { id: 'GRAMMAR' } },
      })),
    });
  };
  try {
    return await checkEntry(entry, {
      supabaseUrl: status.API_URL,
      secretKey: status.SECRET_KEY,
      publicKey: headers.apikey ?? '',
      signIn: headers.authorization ?? '',
    });
  } finally {
    globalThis.fetch = real;
  }
}

/** Moves this account to a place on earth where it is now about noon, about 22:00 or in the mercy hour. */
export async function makeIt(email: string, time: 'noon' | 'evening' | 'mercy') {
  const hour = { noon: 12, evening: 22, mercy: 23 }[time];
  // "Etc/GMT-3" is three hours ahead. From -11 to +12 they cover every hour once.
  const offset = ((hour - new Date().getUTCHours() + 36) % 24) - 12;
  const timezone = `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
  const today = new Date(Date.now() + offset * 3_600_000).toISOString().slice(0, 10);
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.email === email);
  const { error } = await admin
    .from('profiles')
    .update({ timezone, days_filled_through: null, ...(time === 'evening' && { color_from: today }) })
    .eq('user_id', user?.id ?? '');
  if (error) throw error;
  return today;
}
