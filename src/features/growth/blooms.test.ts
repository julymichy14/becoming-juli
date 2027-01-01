import { addMonths, byHabit, calendar, ordinal, stemsFor, type BloomDay, type Grown } from './blooms';

const read = { habit_id: 'r', name: 'Read', plant: 'lavender' as const };
const walk = { habit_id: 'w', name: 'Walk', plant: 'cosmos' as const };

test('blooms are added up per habit, under their newest name', () => {
  const days: BloomDay[] = [
    { day: '2027-01-01', habits: [read, walk] },
    { day: '2027-01-02', habits: [{ ...walk, name: 'Long walk' }] },
  ];
  expect(byHabit(days)).toEqual([
    { ...walk, name: 'Long walk', count: 2 },
    { ...read, count: 1 },
  ]);
});

test('a bouquet shows every bloom while they fit, and keeps every habit when they do not', () => {
  const grown = (a: number, b: number): Grown[] => [
    { ...read, count: a },
    { ...walk, count: b },
  ];
  expect(stemsFor(grown(7, 5))).toEqual([
    ['lavender', 7],
    ['cosmos', 5],
  ]);
  expect(stemsFor(grown(300, 1))).toEqual([
    ['lavender', 48],
    ['cosmos', 1],
  ]);
});

test('a month begins on its own weekday', () => {
  const january = calendar('2027-01'); // January 1, 2027 is a Friday
  expect(january[0]).toEqual([null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
  expect(january.flat().filter(Boolean)).toHaveLength(31);
  expect(calendar('2027-02')).toHaveLength(4); // begins on a Monday, with 28 days
});

test('months cross the new year, and numbers get their ending', () => {
  expect(addMonths('2026-12', 1)).toBe('2027-01');
  expect(addMonths('2027-01', -1)).toBe('2026-12');
  expect([1, 10, 22, 103, 111].map(ordinal)).toEqual(['1st', '10th', '22nd', '103rd', '111th']);
});
