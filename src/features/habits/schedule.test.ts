import { describeDays, describeNext, describePlan, readPlan } from './schedule';

test.each([
  [[1, 2, 3, 4, 5, 6, 7], 'Every day'],
  [[5, 4, 3, 2, 1], 'Weekdays'],
  [[6, 7], 'Weekends'],
  [[7, 1, 3], 'Mon, Wed, Sun'],
])('%j is "%s"', (days, text) => {
  expect(describeDays(days)).toBe(text);
});

const plan = {
  repeats: 'weekly',
  weekdays: [1, 2, 3, 4, 5, 6, 7],
  repeat_week: null,
  repeat_day: null,
  repeat_month: null,
  repeat_every: null,
  starts_on: null,
  ends_on: null,
};

test.each([
  [{}, 'Every day'],
  [{ starts_on: '2027-01-04', ends_on: '2027-03-31' }, 'Every day from Jan 4, 2027 until Mar 31, 2027'],
  [{ repeats: 'month_weekday', repeat_week: 1, weekdays: [1] }, 'First Monday of the month'],
  [{ repeats: 'month_weekday', repeat_week: 5, weekdays: [7] }, 'Last Sunday of the month'],
  [{ repeats: 'month_day', repeat_day: 22 }, 'The 22nd of the month'],
  [{ repeats: 'month_day', repeat_day: 13 }, 'The 13th of the month'],
  [{ repeats: 'month_day', repeat_day: 31 }, 'Last day of the month'],
  [{ repeats: 'yearly', repeat_month: 3, repeat_day: 4 }, 'Every March 4'],
  [{ repeats: 'every_weeks', repeat_every: 2, starts_on: '2027-01-04' }, 'Every 2 weeks'],
  [{ repeats: 'every_days', repeat_every: 1, starts_on: '2027-01-04' }, 'Every day'],
])('%j is "%s"', (change, text) => {
  expect(describePlan({ ...plan, ...change })).toBe(text);
});

test('the next day, or that it is over', () => {
  expect(describeNext('2027-02-01')).toBe('Next: Feb 1, 2027');
  expect(describeNext(null)).toBe('Over');
  expect(describeNext(undefined)).toBe('');
});

test('reads the form', () => {
  const read = (fields: Record<string, string>) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.append(name, value);
    return readPlan(form);
  };
  expect(read({ often: 'weekly' })).toBe('Choose at least one day.');
  expect(read({ often: 'monthly', 'month-by': 'weekday', 'month-week': '1', 'month-weekday': '1' })).toMatchObject({
    p_repeats: 'month_weekday',
    p_repeat_week: 1,
    p_weekdays: [1],
  });
  expect(read({ often: 'every', every: '2', 'every-unit': 'every_weeks', 'starts-on': '2027-01-04' })).toMatchObject({
    p_repeats: 'every_weeks',
    p_repeat_every: 2,
    p_starts_on: '2027-01-04',
  });
  expect(read({ often: 'weekly', weekday: '1', 'starts-on': '2027-02-01', 'ends-on': '2027-01-01' })).toBe(
    'The last day is before the first one.',
  );
});
