import { byCategory, habitsToTend, spell, writeLetter } from './letter';
import type { Week, WeekHabit } from './useLetters';

const habit = (name: string, done: number, planned: number, more: Partial<WeekHabit> = {}): WeekHabit => ({
  habit_id: name,
  name,
  plant: 'rose',
  category: '',
  minutes: 0,
  done,
  planned,
  ...more,
});
const week = (habits: WeekHabit[], more: Partial<Week> = {}): Week => ({
  week: '2026-12-28',
  can_change: false,
  days: 7,
  minutes_earned: 0,
  minutes_spent: 0,
  habits,
  ...more,
});

test('tells what was done, what was steady, the measured time, and one idea', () => {
  const now = week([habit('Pray', 7, 7), habit('Read', 5, 7, { minutes: 125 }), habit('Code', 2, 5)]);
  expect(writeLetter(now, week([habit('Pray', 4, 7)]))).toEqual([
    'This week, 14 of your 19 planned habits came into bloom. The week before, it was 4 of 7.',
    'Pray bloomed every time it was planned.',
    'You gave 2 hours and 5 minutes to habits with a focus timer.',
    'Code bloomed 2 of 5 times. For next week, you could keep the 2 days that suit it best, and let the others rest.',
  ]);
});

test('compares only weeks with enough days', () => {
  const now = week([habit('Pray', 1, 1)]);
  expect(writeLetter(now)[0]).toBe('This week, 1 of your 1 planned habit came into bloom.');
  expect(writeLetter(now, week([habit('Pray', 1, 2)], { days: 2 })).join()).not.toContain('week before');
});

test('claims nothing that did not happen', () => {
  expect(writeLetter(week([]))).toEqual([expect.stringContaining('Nothing was planned this week')]);
  const text = writeLetter(week([habit('Pray', 0, 7)]));
  expect(text).toHaveLength(2);
  expect(text[0]).toContain('none came into bloom');
  expect(text[1]).toContain('Pray was planned 7 times and is still a seed.');
});

test('a habit planned once is never called weak', () => {
  expect(habitsToTend(week([habit('Call home', 0, 1), habit('Read', 3, 6)]))).toEqual([]);
});

test('groups by category, or not at all', () => {
  expect(byCategory(week([habit('a', 1, 2)]))).toEqual([]);
  expect(
    byCategory(
      week([habit('a', 1, 2), habit('b', 2, 3, { category: 'Mind' }), habit('c', 1, 1, { category: 'Mind' })]),
    ),
  ).toEqual([
    { name: 'Mind', done: 3, planned: 4 },
    { name: 'No category', done: 1, planned: 2 },
  ]);
});

test.each([
  [0, '0 minutes'],
  [1, '1 minute'],
  [60, '1 hour'],
  [295, '4 hours and 55 minutes'],
])('spells %i minutes', (minutes, words) => {
  expect(spell(minutes)).toBe(words);
});
