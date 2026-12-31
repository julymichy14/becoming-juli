/** Numbered as in the database: 1 is Monday, 7 is Sunday. */
export const weekdays = [
  { value: 1, short: 'Mon', long: 'Monday' },
  { value: 2, short: 'Tue', long: 'Tuesday' },
  { value: 3, short: 'Wed', long: 'Wednesday' },
  { value: 4, short: 'Thu', long: 'Thursday' },
  { value: 5, short: 'Fri', long: 'Friday' },
  { value: 6, short: 'Sat', long: 'Saturday' },
  { value: 7, short: 'Sun', long: 'Sunday' },
];

/** [1,2,3,4,5] becomes "Weekdays". */
export function describeDays(days: number[]) {
  const key = [...days].sort().join('');
  if (key === '1234567') return 'Every day';
  if (key === '12345') return 'Weekdays';
  if (key === '67') return 'Weekends';
  return weekdays
    .filter(({ value }) => days.includes(value))
    .map(({ short }) => short)
    .join(', ');
}
