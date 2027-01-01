import { addDays } from '../../lib/dates';
import { habitStatistics, moodStatistics, type DayTotal } from './statistics';

// 2027-01-04 is a Monday. Each number is how many of 2 habits were done; null is a day with nothing planned.
const from = (first: string, done: (number | null)[]): DayTotal[] =>
  done.flatMap((n, i) => (n === null ? [] : [{ day: addDays(first, i), planned: 2, done: n }]));

const days = from('2027-01-04', [...[2, 2, 2, 2, 2, 2, 1], ...[0, 0, null, 0, 1, 0, 1], ...[1, 1, 1, 1, 1, 1, 1]]);

test('the best and the hardest week, by the share of what was planned', () => {
  const { week } = habitStatistics(days, '2027', '2027-02-01');
  expect(week.best).toMatchObject({ start: '2027-01-04', planned: 14, done: 13 });
  expect(week.hardest).toMatchObject({ start: '2027-01-11', planned: 12, done: 2 });
});

test('streaks and pauses pass over days with nothing planned', () => {
  const { streak, pause } = habitStatistics(days, '2027', '2027-02-01');
  expect(streak).toEqual({ from: '2027-01-17', to: '2027-01-24', days: 8 });
  expect(pause).toEqual({ from: '2027-01-11', to: '2027-01-14', days: 3 });
});

test('a week or month that is not over is not judged, nor is a single one', () => {
  const { week, month } = habitStatistics(days, '2027', '2027-01-17');
  expect(week).toEqual({});
  expect(month).toEqual({});
});

test('equally good weeks have no hardest one', () => {
  const equal = from('2027-01-04', Array<number>(14).fill(2));
  expect(habitStatistics(equal, '2027', '2027-02-01').week).toEqual({});
});

test('a week at the end of the year is whole, and belongs to its Monday', () => {
  const turn = [...from('2026-12-21', Array<number>(7).fill(2)), ...from('2026-12-28', [0, 0, 0, 0, 2, 2, 2])];
  const { week, month } = habitStatistics(turn, '2026', '2027-02-01');
  expect(week.hardest).toMatchObject({ start: '2026-12-28', days: 7, done: 6 });
  expect(month).toEqual({});
});

test('when a mood came most, with the weeks that are equal', () => {
  const color = (day: string, mood: string) => ({ day, mood });
  const colors = [
    color('2027-01-04', 'joyful'),
    color('2027-01-05', 'joyful'),
    color('2027-01-12', 'joyful'),
    color('2027-01-13', 'joyful'),
    color('2027-02-02', 'joyful'),
    color('2027-01-06', 'sad'),
  ];
  expect(moodStatistics(colors, 'joyful', '2027')).toEqual({
    count: 5,
    week: { start: '2027-01-04', count: 2, others: 1 },
    month: { start: '2027-01', count: 4, others: 0 },
  });
  expect(moodStatistics(colors, 'calm', '2027')).toEqual({ count: 0, week: undefined, month: undefined });
});
