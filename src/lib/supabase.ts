import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('Missing Supabase settings. Copy .env.example to .env.local and fill it in.');

/** Where the browser keeps the session. Named, because other sites on github.io share the same storage. */
export const sessionKey = 'becoming-juli-session';

export const supabase = createClient<Database>(url, key, {
  auth: {
    storageKey: sessionKey,
    // A reset link opens in Safari even when it was requested in the installed app.
    // "implicit" links work in any browser; the default kind only works where it was requested.
    flowType: 'implicit',
  },
});
