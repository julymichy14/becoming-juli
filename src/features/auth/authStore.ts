import type { Session } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { queryClient } from '../../lib/queryClient';
import { sessionKey, supabase } from '../../lib/supabase';
import { silenceDevice } from '../notifications/push';

export type User = { id: string; email: string };
type AuthState = {
  user: User | null;
  /** True after opening a password reset link, until a new password is saved. */
  recovering: boolean;
  /** Something to tell the person on the sign-in page. */
  notice: string;
};

/** Saved too, so refreshing halfway through a reset does not skip it. */
const recoveringKey = `${sessionKey}-recovering`;

const toUser = (session: Session | null): User | null =>
  session && { id: session.user.id, email: session.user.email ?? '' };

/**
 * Reads the saved session without contacting the server, so the app opens at once
 * and also opens offline. This only decides which screen to show. The server checks
 * the real session on every request, so faking it reveals an empty app.
 */
function savedUser(): User | null {
  try {
    return toUser(JSON.parse(localStorage.getItem(sessionKey) ?? 'null') as Session | null);
  } catch {
    return null;
  }
}

/** A used or old reset link returns as /#error=…. Remember that, then clean the address. */
function takeLinkError() {
  if (!window.location.hash.includes('error_code=')) return '';
  window.history.replaceState(null, '', '#/today');
  return 'That reset link is too old or was already used. Ask for a new one.';
}

let state: AuthState = {
  user: savedUser(),
  recovering: localStorage.getItem(recoveringKey) !== null,
  notice: takeLinkError(),
};
const listeners = new Set<() => void>();

function setState(next: AuthState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function setRecovering(recovering: boolean) {
  if (recovering) localStorage.setItem(recoveringKey, 'yes');
  else localStorage.removeItem(recoveringKey);
  return recovering;
}

// Listening starts when this file loads, not inside a component, because the
// "password recovery" event can fire before React has drawn anything.
// Every open tab receives these events, so they all stay in step.
supabase.auth.onAuthStateChange((event, session) => {
  switch (event) {
    case 'PASSWORD_RECOVERY':
      setState({ user: toUser(session), recovering: setRecovering(true), notice: '' });
      break;
    case 'USER_UPDATED': // the new password was saved
      setState({ user: toUser(session), recovering: setRecovering(false), notice: '' });
      break;
    case 'SIGNED_OUT': // by any route, also when the session was ended elsewhere
      silenceDevice().catch(() => {});
      queryClient.clear();
      setState({ user: null, recovering: setRecovering(false), notice: '' });
      break;
    default: {
      // Offline, an expired session cannot be renewed and arrives as null. It is still saved, so keep it.
      const user = toUser(session) ?? savedUser();
      setState({ ...state, user, notice: user ? '' : state.notice });
      // Back online: load again whatever failed while the session was out of date.
      if (event === 'TOKEN_REFRESHED') void queryClient.invalidateQueries();
    }
  }
});

/** Signs out this device only. Returns the error if the person is still signed in. */
export async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (!error) return null;
  if (state.user) return error;
  setState({
    ...state,
    notice: 'You are signed out on this device, but the server could not be reached to confirm it.',
  });
  return null;
}

export function useAuth() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}
