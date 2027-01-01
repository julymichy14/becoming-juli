import { fromDay } from '../../lib/dates';
import type { Habit } from './useHabits';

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

export const weeksOfMonth = ['First', 'Second', 'Third', 'Fourth', 'Last'];
export const months = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date(2027, i, 15)),
);

type Plan = Pick<
  Habit,
  'repeats' | 'weekdays' | 'repeat_week' | 'repeat_day' | 'repeat_month' | 'repeat_every' | 'starts_on' | 'ends_on'
>;

const ordinal = (n: number) => {
  const ending = { one: 'st', two: 'nd', few: 'rd' }[
    new Intl.PluralRules('en-US', { type: 'ordinal' }).select(n) as 'one'
  ];
  return `${n}${ending ?? 'th'}`;
};

const shortDate = (day: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(fromDay(day));

/** "First Monday of the month", "Every 2 weeks", "Every day until Mar 31, 2027". */
export function describePlan(plan: Plan) {
  const { repeats, repeat_every: every, repeat_day: day, starts_on, ends_on } = plan;
  const unit = repeats.replace('every_', '');
  const text =
    repeats === 'month_weekday'
      ? `${weeksOfMonth[(plan.repeat_week ?? 1) - 1]} ${weekdays.find(({ value }) => value === plan.weekdays[0])?.long} of the month`
      : repeats === 'month_day'
        ? day === 31
          ? 'Last day of the month'
          : `The ${ordinal(day ?? 1)} of the month`
        : repeats === 'yearly'
          ? `Every ${months[(plan.repeat_month ?? 1) - 1]} ${day}`
          : repeats.startsWith('every_')
            ? every === 1
              ? `Every ${unit.slice(0, -1)}`
              : `Every ${every} ${unit}`
            : describeDays(plan.weekdays);
  // "Every 2 weeks" always has a first day, and the next one already says enough
  const from = starts_on && !repeats.startsWith('every_') ? ` from ${shortDate(starts_on)}` : '';
  return text + from + (ends_on ? ` until ${shortDate(ends_on)}` : '');
}

/** `null` is a habit that is over, `undefined` one that comes every week. */
export const describeNext = (day: string | null | undefined) =>
  day === undefined ? '' : day === null ? 'Over' : `Next: ${shortDate(day)}`;

/** Reads the fields of ScheduleFields. Gives the plan for the database, or a sentence about what is missing. */
export function readPlan(form: FormData) {
  const number = (name: string) => Number(form.get(name));
  const date = (name: string) => String(form.get(name) ?? '') || undefined;
  const range = { p_starts_on: date('starts-on'), p_ends_on: date('ends-on') };
  if (range.p_starts_on && range.p_ends_on && range.p_ends_on < range.p_starts_on) {
    return 'The last day is before the first one.';
  }
  const all = weekdays.map(({ value }) => value); // not used by the other plans, but the database wants some
  switch (form.get('often')) {
    case 'monthly':
      return form.get('month-by') === 'date'
        ? { ...range, p_weekdays: all, p_repeats: 'month_day', p_repeat_day: number('month-day') }
        : {
            ...range,
            p_weekdays: [number('month-weekday')],
            p_repeats: 'month_weekday',
            p_repeat_week: number('month-week'),
          };
    case 'yearly':
      return {
        ...range,
        p_weekdays: all,
        p_repeats: 'yearly',
        p_repeat_month: number('year-month'),
        p_repeat_day: number('month-day'),
      };
    case 'every':
      return { ...range, p_weekdays: all, p_repeats: String(form.get('every-unit')), p_repeat_every: number('every') };
    default:
      if (!form.has('weekday')) return 'Choose at least one day.';
      return { ...range, p_weekdays: form.getAll('weekday').map(Number), p_repeats: 'weekly' };
  }
}
