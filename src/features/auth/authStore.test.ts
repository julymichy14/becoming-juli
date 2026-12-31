import { act, renderHook } from '@testing-library/react';

const sessionKey = 'test-session';
const session = { user: { id: 'a', email: 'a@example.test' } };
let emit: (event: string, session: unknown) => void;

vi.mock('../../lib/supabase', () => ({
  sessionKey: 'test-session',
  supabase: { auth: { onAuthStateChange: (callback: typeof emit) => (emit = callback) } },
}));

/** The store reads storage as it loads, so each test loads a fresh copy. */
async function load() {
  vi.resetModules();
  const { useAuth } = await import('./authStore');
  return renderHook(() => useAuth());
}

afterEach(() => localStorage.clear());

test('starts signed out when nothing is saved, or when the saved data is damaged', async () => {
  expect((await load()).result.current.user).toBeNull();
  localStorage.setItem(sessionKey, '{not json');
  expect((await load()).result.current.user).toBeNull();
});

test('starts signed in from the saved session, and stays so offline', async () => {
  localStorage.setItem(sessionKey, JSON.stringify(session));
  const { result } = await load();
  expect(result.current.user?.id).toBe('a');

  act(() => emit('INITIAL_SESSION', null)); // expired session, no connection to renew it
  expect(result.current.user?.id).toBe('a');
});

test('signing in and out changes the user', async () => {
  const { result } = await load();
  act(() => emit('SIGNED_IN', session));
  expect(result.current.user?.email).toBe('a@example.test');
  act(() => emit('SIGNED_OUT', null));
  expect(result.current.user).toBeNull();
});

test('a reset link asks for a new password until one is saved, even after a refresh', async () => {
  const first = await load();
  act(() => emit('PASSWORD_RECOVERY', session));
  act(() => emit('INITIAL_SESSION', session)); // follows right after, and must not cancel it
  expect(first.result.current.recovering).toBe(true);

  const { result } = await load();
  expect(result.current.recovering).toBe(true);
  act(() => emit('USER_UPDATED', session));
  expect(result.current).toMatchObject({ recovering: false, user: { id: 'a' } });
  expect((await load()).result.current.recovering).toBe(false);
});

test('a failed link leaves a message and a clean address', async () => {
  window.location.hash = '#error=access_denied&error_code=otp_expired';
  const { result } = await load();
  expect(result.current.notice).toMatch(/already used/);
  expect(window.location.hash).toBe('#/today');
});
