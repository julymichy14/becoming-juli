import { describeDays } from './schedule';

test.each([
  [[1, 2, 3, 4, 5, 6, 7], 'Every day'],
  [[5, 4, 3, 2, 1], 'Weekdays'],
  [[6, 7], 'Weekends'],
  [[7, 1, 3], 'Mon, Wed, Sun'],
])('%j is "%s"', (days, text) => {
  expect(describeDays(days)).toBe(text);
});
