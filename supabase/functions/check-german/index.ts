import { checkEntry } from './german.ts';

// Supabase runs this file with Deno, which the other tools here do not know.
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

// The app lives at another address than this function, so the browser asks first whether it may call.
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  try {
    const { entry } = (await request.json()) as { entry?: unknown };
    const result = await checkEntry(String(entry), {
      supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
      secretKey: (JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as { default?: string }).default ?? '',
      publicKey: request.headers.get('apikey') ?? '',
      signIn: request.headers.get('authorization') ?? '',
    });
    return Response.json(result, { headers: cors });
  } catch (error) {
    console.error(String(error)); // never the entry
    return Response.json({ problem: 'failed' }, { status: 500, headers: cors });
  }
});
