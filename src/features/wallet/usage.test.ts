import { addDays } from '../../lib/dates';
import { compare, toWeeks, wholeWeek } from './usage';

const days = (minutes: number[]) => minutes.map((m, i) => ({ day: addDays('2026-12-21', i), minutes: m }));

test('weeks are compared up to the same day', () => {
  const [before, now] = toWeeks(days([10, 10, 10, 50, 50, 50, 50, 5, 5, 5]));
  expect(before?.minutes).toBe(230);
  expect(now).toMatchObject({ monday: '2026-12-28', minutes: 15 });
  expect(now && compare(now, before)).toBe('15 min less than in the same days of the week before.');
});

test('whole weeks, equal weeks and the first week', () => {
  const [first, second] = toWeeks(days([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4]));
  expect(second && compare(second, first)).toBe('3 min more than in the week before.');
  expect(first && compare(first, first)).toBe('The same as in the week before.');
  expect(first && compare(first)).toBe('');
});

test('days to come are empty, not zero', () => {
  const [week] = toWeeks(days([3, 0]));
  expect(week && wholeWeek(week).map(({ minutes }) => minutes)).toEqual([3, 0, null, null, null, null, null]);
});
