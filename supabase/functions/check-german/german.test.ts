// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest';
import { checkEntry, score, type Answer } from './german.ts';

afterEach(() => vi.unstubAllGlobals());

/** What LanguageTool would say about these sentences. Each mistake: the words, the better ones, and its category. */
function answer(sentences: string[], wrong: [words: string, better: string, category?: string][] = [], code = 'de-DE') {
  const text = sentences.join(' ');
  let end = -1;
  const sentenceRanges = sentences.map((s): [number, number] => [end + 1, (end += s.length + 1)]);
  const matches = wrong.flatMap(([words, better, category = 'GRAMMAR']) =>
    [...text.matchAll(new RegExp(words, 'g'))].map(({ index }) => ({
      offset: index,
      length: words.length,
      message: 'Warum',
      replacements: [{ value: better }],
      rule: { id: category, issueType: 'uncategorized', category: { id: category } },
    })),
  );
  return [text, { language: { code }, sentenceRanges, matches } satisfies Answer] as const;
}

test('counts sentences without mistakes, and every mistake', () => {
  const result = score(
    ...answer(['Ich bin sehr müde.', 'Der Frau ist nett.', 'Ich mag Kaffee.'], [['Der Frau', 'Die Frau']]),
  );
  expect(result).toEqual({ correct: 2, mistakes: [{ wrong: 'Der Frau', better: 'Die Frau', why: 'Warum' }] });
});

test('very short and repeated sentences are not counted', () => {
  expect(score(...answer(['Ja.', 'Sehr gut!', 'Ich mag Kaffee.', 'Ich mag Kaffee!'])).correct).toBe(1);
});

test('the same mistake counts once, and spaces and style never', () => {
  const sentences = ['Ich war im Hauss.', 'Das Hauss ist alt.', 'Ich  mag Tee sehr.'];
  const result = score(
    ...answer(sentences, [
      ['Hauss', 'Haus', 'TYPOS'],
      ['  ', ' ', 'TYPOGRAPHY'],
    ]),
  );
  expect(result.mistakes).toHaveLength(1);
  expect(result.correct).toBe(1);
});

test('a name in quotation marks is never a spelling mistake, but grammar still counts', () => {
  const sentences = [
    'Meine Freundin heißt „Milena“.',
    'Milenas Hund ist klein.',
    'Ich mag Milena sehr.',
    'Der "Hauss" ist alt.',
  ];
  const [text, found] = answer(sentences, [['Der "Hauss"', 'Das Haus']]);
  const unknown = ['Milenas', 'Milena“', 'Milena '].map((name) => ({
    offset: text.indexOf(name),
    length: name === 'Milenas' ? 7 : 6,
    message: 'Warum',
    replacements: [{ value: 'Milan' }],
    rule: { id: 'TYPOS', issueType: 'misspelling', category: { id: 'TYPOS' } },
  }));
  const result = score(text, { ...found, matches: [...found.matches, ...unknown] });
  expect(result.correct).toBe(3);
  expect(result.mistakes.map(({ wrong }) => wrong)).toEqual(['Der "Hauss"']);
  const unquoted = text.replace('„Milena“', ' Milena ');
  expect(score(unquoted, { ...found, matches: unknown }).mistakes).not.toHaveLength(0);
});

const settings = { supabaseUrl: 'http://db', secretKey: 'secret', publicKey: 'public', signIn: 'Bearer me' };

/** Stands in for Supabase and for LanguageTool. */
function pretend({
  lock = 'open',
  found = true,
  checker = answer(['Ich bin sehr müde.']) as readonly [string, Answer] | null,
}) {
  const calls: { url: string; headers: Record<string, string>; body: unknown }[] = [];
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, headers: init.headers as Record<string, string>, body: init.body });
    if (url.endsWith('/user')) return Response.json({ id: 'me' });
    if (url.endsWith('/journal_lock')) return Response.json(lock);
    if (url.includes('/journal_entries')) return Response.json(found ? [{ body: checker?.[0] ?? 'Hallo' }] : []);
    if (url.endsWith('/pay_german')) return Response.json(1);
    return checker ? Response.json(checker[1]) : new Response(null, { status: 429 });
  });
  return calls;
}

test('reads as the person, pays as the server, and sends LanguageTool only the words', async () => {
  const calls = pretend({});
  expect(await checkEntry('e1', settings)).toEqual({ correct: 1, mistakes: [], minutes: 1 });
  const [, , read, check, pay] = calls;
  expect(read?.headers).toMatchObject({ apikey: 'public', authorization: 'Bearer me' });
  expect(check?.url).toBe('https://api.languagetool.org/v2/check');
  expect(check?.headers).toBeUndefined();
  expect(String(check?.body)).toBe('text=Ich+bin+sehr+m%C3%BCde.&language=auto&preferredVariants=de-DE');
  expect(pay?.headers).toMatchObject({ apikey: 'secret' });
  expect(pay?.headers).not.toHaveProperty('authorization');
  expect(JSON.parse(String(pay?.body))).toEqual({ p_user: 'me', p_entry: 'e1', p_correct: 1, p_mistakes: 0 });
});

test.each([
  ['closed', { lock: 'closed' }, false],
  ['gone', { found: false }, false],
  ['busy', { checker: null }, true],
  ['not_german', { checker: answer(['I am very tired.'], [], 'en-US') }, true],
] as const)('%s: says so and pays nothing', async (problem, world, asked) => {
  const calls = pretend(world);
  expect(await checkEntry('e1', settings)).toEqual({ problem });
  expect(calls.some(({ url }) => url.includes('languagetool'))).toBe(asked);
  expect(calls.some(({ url }) => url.endsWith('/pay_german'))).toBe(false);
});
