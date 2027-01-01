// Checks one journal entry with LanguageTool and lets the database pay for it.
// It runs on the server, so the minutes never depend on what a browser claims.

const checker = 'https://api.languagetool.org/v2/check';

export type Settings = {
  supabaseUrl: string;
  /** Supabase gives this to its own functions. It never leaves the server. */
  secretKey: string;
  /** What the app sent along: its public key, and who is signed in. */
  publicKey: string;
  signIn: string;
};

export type Mistake = { wrong: string; better: string; why: string };
/** minutes is null when this check could not earn: see pay_german in the database. */
export type Result = { correct: number; mistakes: Mistake[]; minutes: number | null };
export type Problem = { problem: 'closed' | 'gone' | 'not_german' | 'busy' };

/** The part of LanguageTool's answer that is used here. */
export type Answer = {
  language: { code: string };
  sentenceRanges: [start: number, end: number][];
  matches: {
    offset: number;
    length: number;
    message: string;
    replacements: { value: string }[];
    rule: { id: string; issueType: string; category: { id: string } };
  }[];
};

// Advice about taste, double spaces and the shape of quotation marks is no mistake in your German.
const ignored = ['TYPOGRAPHY', 'STYLE', 'COLLOQUIALISMS'];

/** Names the checker does not know: written once in quotation marks, like "Milena", they are never a mistake. */
function namesIn(text: string) {
  const quoted = text.matchAll(/["„“”«»](\p{Lu}[\p{L}-]*(?: \p{Lu}[\p{L}-]*){0,2})["“”«»]/gu);
  return new Set([...quoted].flatMap(([, names = '']) => names.split(' ')));
}

/** Counts correct sentences and mistakes. */
export function score(text: string, { sentenceRanges, matches }: Answer) {
  const names = namesIn(text);
  const wrong = matches.filter(({ rule, offset, length }) => {
    if (ignored.includes(rule.category.id) || ['style', 'register'].includes(rule.issueType)) return false;
    const word = text.slice(offset, offset + length).replace(/^["„“”«»]|["“”«»]$/gu, '');
    const isName = names.has(word) || names.has(word.replace(/s$/, '')); // "Milenas Buch"
    return !(rule.category.id === 'TYPOS' && isName); // only the spelling: grammar still counts
  });
  const sentences = sentenceRanges
    .filter(([start, end]) => !wrong.some(({ offset, length }) => offset < end && offset + length > start))
    .map(
      ([start, end]) =>
        text
          .slice(start, end)
          .toLowerCase()
          .match(/\p{L}+/gu) ?? [],
    )
    .filter((words) => words.length >= 3) // "Ja." is too easy
    .map((words) => words.join(' '));

  // The same word wrong five times is one thing to learn, so it counts once.
  const mistakes = new Map<string, Mistake>();
  for (const { offset, length, message, replacements, rule } of wrong) {
    const words = text.slice(offset, offset + length);
    mistakes.set(`${rule.id} ${words}`, { wrong: words, better: replacements[0]?.value ?? '', why: message });
  }
  return { correct: new Set(sentences).size, mistakes: [...mistakes.values()] }; // a Set drops repeated sentences
}

export async function checkEntry(
  entry: string,
  { supabaseUrl, secretKey, publicKey, signIn }: Settings,
): Promise<Result | Problem> {
  /** Asks Supabase as the person who is signed in, so they can only reach their own entries. */
  async function ask<T>(path: string, body?: object, headers: Record<string, string> = { authorization: signIn }) {
    const answer = await fetch(`${supabaseUrl}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { apikey: publicKey, 'content-type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
    });
    if (!answer.ok) throw new Error(`${path.split('?')[0]} answered ${answer.status}`);
    return (await answer.json()) as T;
  }

  const user = await ask<{ id: string }>('/auth/v1/user');
  if ((await ask<string>('/rest/v1/rpc/journal_lock', {})) === 'closed') return { problem: 'closed' };
  const [found] = await ask<{ body: string }[]>(
    `/rest/v1/journal_entries?select=body&id=eq.${encodeURIComponent(entry)}`,
  );
  if (!found) return { problem: 'gone' };

  let answer: Answer;
  try {
    const reply = await fetch(checker, {
      method: 'POST',
      body: new URLSearchParams({ text: found.body, language: 'auto', preferredVariants: 'de-DE' }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!reply.ok) throw new Error(`LanguageTool answered ${reply.status}`);
    answer = (await reply.json()) as Answer;
  } catch (error) {
    console.error(String(error));
    return { problem: 'busy' };
  }
  if (!answer.language.code.startsWith('de')) return { problem: 'not_german' };

  const { correct, mistakes } = score(found.body, answer);
  const minutes = await ask<number | null>(
    '/rest/v1/rpc/pay_german',
    { p_user: user.id, p_entry: entry, p_correct: correct, p_mistakes: mistakes.length },
    { apikey: secretKey },
  );
  return { correct, mistakes, minutes };
}
