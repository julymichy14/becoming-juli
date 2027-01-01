import { expect, test } from 'vitest';
import { moods } from './moods';
import { mostPoints, readTest, sentences } from './sentences';

/** Answers the same for both sentences of a color. */
const say = (levels: Record<string, number>) => sentences.map(({ mood }) => levels[mood] ?? 0);

test('every color has two sentences', () => {
  for (const { id } of moods) expect(sentences.filter(({ mood }) => mood === id)).toHaveLength(2);
  expect(sentences).toHaveLength(moods.length * 2);
});

test('the strongest color is suggested, only once everything is answered', () => {
  expect(readTest([])).toBeNull();
  expect(readTest(say({ calm: 3 }).with(11, undefined as never))).toBeNull();
  const result = readTest(say({ calm: 3, tired: 2 }));
  expect(result?.strongest).toEqual(['calm']);
  expect(result?.points).toMatchObject({ calm: mostPoints, tired: 4, sad: 0 });
});

test('a tie gives both, and a day where nothing stood out gives none', () => {
  expect(readTest(say({ loved: 2, sad: 2 }))?.strongest.sort()).toEqual(['loved', 'sad']);
  expect(readTest(say({}))?.strongest).toEqual([]);
  expect(readTest(sentences.map(() => 1))?.strongest).toEqual([]);
});
