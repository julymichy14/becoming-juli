import { addDays } from '../../lib/dates';
import type { PlantKind } from '../../lib/flora';

export type Bloom = { habit_id: string; name: string; plant: PlantKind };
export type BloomDay = { day: string; habits: Bloom[] };
export type Grown = Bloom & { count: number };

export const bloomCount = (days: BloomDay[]) => days.reduce((sum, { habits }) => sum + habits.length, 0);
export const inWords = (count: number) => (count === 1 ? '1 bloom' : `${count} blooms`);

/** Each habit with how often it bloomed, the most first. Its newest name and plant are used. */
export function byHabit(days: BloomDay[]): Grown[] {
  const grown = new Map<string, Grown>();
  for (const { habits } of days) {
    for (const habit of habits) {
      grown.set(habit.habit_id, { ...habit, count: (grown.get(habit.habit_id)?.count ?? 0) + 1 });
    }
  }
  return [...grown.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * How many stems each habit gets in a bouquet. A month or a year has more blooms than a bouquet can
 * hold, so then the stems are shared out in the same proportion, and every habit keeps at least one.
 */
export function stemsFor(grown: Grown[], most = 48): [PlantKind, number][] {
  const all = grown.reduce((sum, { count }) => sum + count, 0);
  const share = Math.min(1, most / all);
  return grown.map(({ plant, count }) => [plant, Math.max(1, Math.round(count * share))]);
}

/** The days of a month, like "2027-01", in weeks from Monday to Sunday. Null is a day of another month. */
export function calendar(month: string): (string | null)[][] {
  const weeks: (string | null)[][] = [];
  for (let monday = mondayOf(`${month}-01`); monday.slice(0, 7) <= month; monday = addDays(monday, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => (day.startsWith(month) ? day : null)),
    );
  }
  return weeks;
}

/** The Monday of the week a day is in. */
export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T12:00Z`).getUTCDay() + 6) % 7));

/** The same kind of month, some months later: ("2026-12", 1) is "2027-01". */
export function addMonths(month: string, months: number) {
  const [year = 0, number = 1] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + months, 1)).toISOString().slice(0, 7);
}

export const formatMonth = (month: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(`${month}-01T12:00`));

/** "1st", "22nd", "100th" */
export function ordinal(number: number) {
  const ending = { one: 'st', two: 'nd', few: 'rd' }[
    new Intl.PluralRules('en-US', { type: 'ordinal' }).select(number) as string
  ];
  return `${number}${ending ?? 'th'}`;
}
