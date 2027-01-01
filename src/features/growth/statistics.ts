import { addDays } from '../../lib/dates';
import { mondayOf } from './blooms';

export type DayTotal = { day: string; planned: number; done: number };
export type Period = { start: string; days: number; planned: number; done: number };
export type Run = { from: string; to: string; days: number };

/** Adds days up into weeks or months. `startOf` says which one a day belongs to. */
function group(days: DayTotal[], startOf: (day: string) => string): Period[] {
  const periods = new Map<string, Period>();
  for (const { day, planned, done } of days) {
    const start = startOf(day);
    const before = periods.get(start) ?? { start, days: 0, planned: 0, done: 0 };
    periods.set(start, { start, days: before.days + 1, planned: before.planned + planned, done: before.done + done });
  }
  return [...periods.values()];
}

const share = ({ planned, done }: Period) => done / planned;

/** The best and the hardest, by the share of what was planned. Nothing is called the worst while there is only one. */
function extremes(periods: Period[]) {
  const sorted = [...periods].sort((a, b) => share(b) - share(a) || b.done - a.done || a.start.localeCompare(b.start));
  const best = sorted[0];
  const hardest = sorted.at(-1);
  return best && hardest && share(best) > share(hardest) ? { best, hardest } : {};
}

/** The longest row of days that fit. Days with nothing planned, such as rest days, neither count nor break it. */
function longestRun(days: DayTotal[], fits: (day: DayTotal) => boolean): Run | undefined {
  let longest: Run | undefined;
  let now: Run | undefined;
  for (const day of days) {
    now = fits(day) ? { from: now?.from ?? day.day, to: day.day, days: (now?.days ?? 0) + 1 } : undefined;
    if (now && now.days > (longest?.days ?? 0)) longest = now;
  }
  return longest;
}

/** `days` are in order and only hold days that are over. */
export function habitStatistics(days: DayTotal[], year: string, today: string) {
  const inYear = days.filter(({ day }) => day.startsWith(year));
  // Only what is over, and only when enough was planned to compare it fairly
  const weeks = group(days, mondayOf).filter(
    (week) => week.start.startsWith(year) && addDays(week.start, 6) < today && week.days >= 3,
  );
  const months = group(inYear, (day) => day.slice(0, 7)).filter(
    (month) => month.start < today.slice(0, 7) && month.days >= 7,
  );
  const weekdays = group(inYear, (day) => String(new Date(`${day}T12:00Z`).getUTCDay())).filter(
    ({ days: n }) => n >= 3,
  );
  return {
    week: extremes(weeks),
    month: extremes(months),
    weekday: extremes(weekdays),
    streak: longestRun(inYear, ({ done }) => done > 0),
    pause: longestRun(inYear, ({ done }) => done === 0),
  };
}

export type Peak = { start: string; count: number; others: number };

/** The week or month with the most days of one mood. `others` have just as many. */
function peak(days: string[], startOf: (day: string) => string): Peak | undefined {
  const counts = new Map<string, number>();
  for (const day of days) counts.set(startOf(day), (counts.get(startOf(day)) ?? 0) + 1);
  const count = Math.max(...counts.values());
  const top = [...counts].filter(([, n]) => n === count).map(([start]) => start);
  const first = top.sort()[0];
  if (!first) return undefined;
  return { start: first, count, others: top.length - 1 };
}

/** For one mood: how many days of the year, and when it came most. */
export function moodStatistics(colors: { day: string; mood: string }[], mood: string, year: string) {
  const days = colors.filter((color) => color.mood === mood).map(({ day }) => day);
  const inYear = days.filter((day) => day.startsWith(year));
  return {
    count: inYear.length,
    week: peak(
      days.filter((day) => mondayOf(day).startsWith(year)),
      mondayOf,
    ),
    month: peak(inYear, (day) => day.slice(0, 7)),
  };
}
