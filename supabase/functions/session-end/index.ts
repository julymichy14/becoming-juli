import { announceEndedSessions } from './push.ts';

// Supabase runs this file with Deno, which the other tools here do not know.
declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: () => Promise<Response>): void };

// Anyone may call this address, and it is harmless: it takes no input, tells nothing back, and only
// sends what is due. The database marks each session first, so calling it twice sends nothing twice.
Deno.serve(async () => {
  try {
    const sent = await announceEndedSessions({
      supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
      secretKey: (JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as { default?: string }).default ?? '',
      pushKey: JSON.parse(Deno.env.get('PUSH_KEY') ?? '{}') as JsonWebKey,
    });
    console.log(`Sent to ${sent}`);
  } catch (error) {
    console.error(String(error));
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204 });
});
