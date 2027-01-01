import { formatWeek, msUntilNextDay } from './dates';

const minute = 60_000;

test.each([
  // 22:30 UTC is 23:30 in Berlin
  ['half an hour before midnight', '2026-12-31', 'Europe/Berlin', '2026-12-31T22:30:00Z', 30 * minute + 2000],
  ['long before midnight: at most an hour', '2026-12-31', 'Europe/Berlin', '2026-12-31T08:00:00Z', 60 * minute],
  [
    'in the timezone of the account, not of the device',
    '2026-12-31',
    'America/New_York',
    '2027-01-01T04:59:00Z',
    minute + 2000,
  ],
  ['exactly at midnight, before the new day is loaded', '2026-12-31', 'UTC', '2027-01-01T00:00:00Z', minute],
  ['just after midnight', '2027-01-01', 'UTC', '2027-01-01T00:00:01Z', 60 * minute],
])('waits until the next day: %s', (_, day, timezone, now, expected) => {
  expect(msUntilNextDay(day, timezone, new Date(now))).toBe(expected);
});

test.each([
  ['2026-12-28', 'December 28 to January 3'],
  ['2027-01-04', 'January 4 to 10'],
  ['2027-03-22', 'March 22 to 28'], // the clocks change in this week
])('names the week of %s', (monday, name) => {
  expect(formatWeek(monday)).toBe(name);
});
