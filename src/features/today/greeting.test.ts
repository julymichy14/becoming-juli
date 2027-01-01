import { placePlants } from './Garden';
import { greet, verseFor } from './greeting';

test('greets by the time of day, with a name only if there is one', () => {
  const at = (hour: number) => new Date(2027, 0, 2, hour);
  expect(greet('Rose', at(5))).toBe('Good morning, Rose');
  expect(greet('', at(12))).toBe('Good afternoon');
  expect(greet('', at(18))).toBe('Good evening');
  expect(greet('', at(2))).toBe('Good evening');
});

test('a verse stays all day and changes the next', () => {
  expect(verseFor('2027-01-02')).toEqual(verseFor('2027-01-02'));
  expect(verseFor('2027-01-02')).not.toEqual(verseFor('2027-01-03'));
  expect(verseFor('2027-01-02').words).not.toBe('');
});

test.each([0, 1, 5, 6, 7, 20])('a garden of %i has a place inside the picture for everyone', (count) => {
  const places = placePlants(count);
  expect(places).toHaveLength(count);
  for (const { x, scale } of places) {
    expect(x - 36 * scale).toBeGreaterThanOrEqual(-0.5);
    expect(x + 36 * scale).toBeLessThanOrEqual(480.5);
  }
});
