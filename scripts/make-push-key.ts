// Makes the key pair for notifications. Run once: node scripts/make-push-key.ts
// The private half goes into a file that Git ignores. The public half is printed.
import { writeFileSync } from 'node:fs';
import { publicKey } from '../supabase/functions/session-end/push.ts';

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', pair.privateKey);
// "wx": stop if the file exists, because a new key would silence every device that said yes.
writeFileSync('push-key.local', JSON.stringify({ kty, crv, x, y, d }), { flag: 'wx', mode: 0o600 });
console.log('Private half: saved in push-key.local. Never share or commit it.');
console.log(`Public half:  ${publicKey({ x, y })}`);
