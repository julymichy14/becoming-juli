// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest';
import { announceEndedSessions, authorization, publicKey } from './push.ts';

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pushKey = await crypto.subtle.exportKey('jwk', pair.privateKey);
const decode = (text: string) => Uint8Array.from(Buffer.from(text, 'base64url'));
afterEach(() => vi.unstubAllGlobals());

test('the pass is for that push service, short-lived, and really signed', async () => {
  const header = await authorization('https://web.push.apple.com/abc', pushKey);
  const [, token = '', key = ''] = /^vapid t=(\S+), k=(\S+)$/.exec(header) ?? [];
  const [head = '', claims = '', signature = ''] = token.split('.');

  const { aud, exp, sub } = JSON.parse(Buffer.from(claims, 'base64url').toString());
  expect(aud).toBe('https://web.push.apple.com');
  expect(sub).toMatch(/^https:/);
  expect(exp - Date.now() / 1000).toBeLessThan(24 * 60 * 60);

  // Check it the way Apple does: with nothing but the public half
  expect(key).toBe(publicKey(pushKey));
  const verifier = await crypto.subtle.importKey('raw', decode(key), { name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'verify',
  ]);
  const signed = new TextEncoder().encode(`${head}.${claims}`);
  expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, verifier, decode(signature), signed)).toBe(
    true,
  );
});

/** Stands in for the database and for Apple. Each device answers with the statuses given, one per try. */
function pretend(devices: Record<string, number[]>) {
  const calls: string[] = [];
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push(`${init.method} ${url}`);
    if (url.endsWith('claim_ended_sessions'))
      return Response.json(Object.keys(devices).map((name) => ({ endpoint: `https://web.push.apple.com/${name}` })));
    if (init.method === 'DELETE') return new Response(null, { status: 204 });
    expect(init.body).toBeUndefined();
    const status = devices[url.split('/').at(-1) ?? '']?.shift();
    if (!status) throw new Error('no connection');
    return new Response(null, { status });
  });
  return calls;
}
const settings = { supabaseUrl: 'http://db', secretKey: 'x', pushKey };

test('one unreachable device does not stop the others, and a removed one is forgotten', async () => {
  const calls = pretend({ gone: [410], unreachable: [], fine: [201] });
  expect(await announceEndedSessions(settings, 0)).toBe(1);
  expect(calls.filter((call) => call.startsWith('DELETE'))).toEqual([
    'DELETE http://db/rest/v1/push_devices?endpoint=eq.https%3A%2F%2Fweb.push.apple.com%2Fgone',
  ]);
});

test('tries again when the push service is busy, but not when it says no', async () => {
  const calls = pretend({ busy: [503, 429, 201], refused: [403, 201] });
  expect(await announceEndedSessions(settings, 0)).toBe(1);
  expect(calls.filter((call) => call.endsWith('/busy'))).toHaveLength(3);
  expect(calls.filter((call) => call.endsWith('/refused'))).toHaveLength(1);
});

test('with a missing key it stops before taking any session', async () => {
  const calls = pretend({ fine: [201] });
  await expect(announceEndedSessions({ ...settings, pushKey: {} }, 0)).rejects.toThrow();
  expect(calls).toEqual([]);
});
