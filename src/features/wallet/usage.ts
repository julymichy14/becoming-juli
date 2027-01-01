import { addDays } from '../../lib/dates';

export type DayUse = { day: string; minutes: number };
export type WeekUse = { monday: string; minutes: number; days: DayUse[] };

const sum = (days: DayUse[]) => days.reduce((total, { minutes }) => total + minutes, 0);

/** Groups the days, which begin on a Monday and have no gaps, into weeks. The last one may not be over. */
export function toWeeks(days: DayUse[]): WeekUse[] {
  const weeks: WeekUse[] = [];
  for (let i = 0; i < days.length; i += 7) {
    const week = days.slice(i, i + 7);
    if (week[0]) weeks.push({ monday: week[0].day, minutes: sum(week), days: week });
  }
  return weeks;
}

/** All seven days, also the ones that are still to come. */
export const wholeWeek = (week: WeekUse): { day: string; minutes: number | null }[] =>
  Array.from({ length: 7 }, (_, i) => week.days[i] ?? { day: addDays(week.monday, i), minutes: null });

/** Compares equally long parts, so a week that has just begun does not look better than it is. */
export function compare(week: WeekUse, before?: WeekUse) {
  if (!before) return '';
  const over = week.days.length === 7;
  const difference = week.minutes - sum(before.days.slice(0, week.days.length));
  const then = over ? 'the week before' : 'the same days of the week before';
  if (difference === 0) return `The same as in ${then}.`;
  return `${Math.abs(difference)} min ${difference < 0 ? 'less' : 'more'} than in ${then}.`;
}
