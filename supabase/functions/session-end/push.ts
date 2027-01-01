// Sends the session-end notification. Uses only what browsers, Node and Supabase all have built in.

export type Settings = {
  supabaseUrl: string;
  /** Supabase gives this to its own functions. It never leaves the server. */
  secretKey: string;
  /** Proves to Apple and Google that a message comes from us. Made by scripts/make-push-key.ts. */
  pushKey: JsonWebKey;
};

/** Who is sending, so a push service could reach us. */
const sender = 'https://julymichy14.github.io/becoming-juli/';

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
const encode = (value: object) => base64url(new TextEncoder().encode(JSON.stringify(value)));

/** The half of the key that the app gives to the browser: "04", then x and y. */
export function publicKey({ x = '', y = '' }: JsonWebKey) {
  const bytes = (text: string) => atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return base64url(Uint8Array.from(`\x04${bytes(x)}${bytes(y)}`, (c) => c.charCodeAt(0)));
}

/** Fails here if the key is missing or damaged. */
const readKey = (pushKey: JsonWebKey) =>
  crypto.subtle.importKey('jwk', pushKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);

/** A signed pass for one push service, valid for 12 hours (RFC 8292). */
export async function authorization(endpoint: string, pushKey: JsonWebKey) {
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60, sub: sender };
  const unsigned = `${encode({ typ: 'JWT', alg: 'ES256' })}.${encode(claims)}`;
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    await readKey(pushKey),
    new TextEncoder().encode(unsigned),
  );
  return `vapid t=${unsigned}.${base64url(new Uint8Array(signature))}, k=${publicKey(pushKey)}`;
}

/**
 * Sends one empty message: the words are in public/push.js, so nothing about you passes through Apple or Google.
 * Tries three times, for a push service that is busy or briefly out of reach.
 */
async function send(endpoint: string, pushKey: JsonWebKey, waitMs: number) {
  const headers = {
    authorization: await authorization(endpoint, pushKey),
    ttl: '600', // after ten minutes it is no longer useful
    urgency: 'high', // now, not when the phone next wakes up
    topic: 'session-end',
  };
  let status = 0; // 0: no answer at all
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) await new Promise((done) => setTimeout(done, waitMs));
    try {
      const answer = await fetch(endpoint, {
        method: 'POST',
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
      status = answer.status;
      if (answer.ok) return status;
      // The reason, never the address.
      console.error(`${new URL(endpoint).host} answered ${status}: ${await answer.text()}`);
      if (status !== 429 && status < 500) return status; // asking again would not help
    } catch {
      status = 0;
      console.error(`${new URL(endpoint).host} did not answer`);
    }
  }
  return status;
}

/** Tells every device whose session just ended. Returns how many were reached. */
export async function announceEndedSessions({ supabaseUrl, secretKey, pushKey }: Settings, waitMs = 3000) {
  // Before asking what to send, because the database never hands out a session twice.
  await readKey(pushKey);

  const database = (path: string, method: string) =>
    fetch(`${supabaseUrl}/rest/v1/${path}`, {
      method,
      headers: { apikey: secretKey, 'content-type': 'application/json' },
      body: method === 'POST' ? '{}' : undefined,
    });
  const claimed = await database('rpc/claim_ended_sessions', 'POST');
  if (!claimed.ok) throw new Error(`The database answered ${claimed.status}`);
  const devices = (await claimed.json()) as { endpoint: string }[];

  const reached = await Promise.all(
    devices.map(async ({ endpoint }) => {
      const status = await send(endpoint, pushKey, waitMs);
      // The app was removed from that device, or it was signed out.
      if (status === 404 || status === 410) {
        await database(`push_devices?endpoint=eq.${encodeURIComponent(endpoint)}`, 'DELETE').catch(() => {});
      }
      return status >= 200 && status < 300;
    }),
  );
  return reached.filter(Boolean).length;
}
