import { formatTimeLeft } from './time';

test.each([
  [20 * 60_000, '20:00'],
  [754_000, '12:34'],
  [1, '0:01'],
  [0, '0:00'],
  [-5000, '0:00'],
  [3_723_000, '1:02:03'],
])('%d ms is shown as %s', (ms, text) => {
  expect(formatTimeLeft(ms)).toBe(text);
});
