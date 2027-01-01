/** Turns the database's "2026-12-31" into a date. Noon keeps it on the same day everywhere. */
export const fromDay = (day: string) => new Date(`${day}T12:00`);

/** "Thursday, December 31", in the device's own timezone. */
export function formatDay(date: Date) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(date);
}

/** Whole days from one date to another, both like "2026-12-31". */
export const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** The same kind of date, some days later. Use a negative number for earlier. */
export const addDays = (day: string, days: number) =>
  new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);

/** "December 28 to January 3" or "January 4 to 10", for the week that begins on this Monday. */
export function formatWeek(monday: string) {
  const format = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' });
  const first = fromDay(monday);
  const last = fromDay(addDays(monday, 6));
  const sameMonth = first.getMonth() === last.getMonth();
  return `${format.format(first)} to ${sameMonth ? last.getDate() : format.format(last)}`;
}

const minute = 60_000;

/**
 * How long until the day after `day` begins in `timezone`, in milliseconds.
 * Never more than an hour, so a clock change (summer time) is noticed on the way.
 */
export function msUntilNextDay(day: string, timezone: string, now: Date) {
  // Swedish writes dates the way the database does: 2026-12-31 23:59:30
  const [date, time = ''] = now.toLocaleString('sv-SE', { timeZone: timezone }).split(' ');
  if (date !== day) return minute; // this device's clock disagrees with the database: check again soon
  const [hours = 0, minutes = 0, seconds = 0] = time.split(':').map(Number);
  const left = (24 * 60 * 60 - (hours * 60 * 60 + minutes * 60 + seconds)) * 1000;
  return Math.min(left + 2000, 60 * minute);
}
