/** Turns the database's "2026-12-31" into a date. Noon keeps it on the same day everywhere. */
export const fromDay = (day: string) => new Date(`${day}T12:00`);

/** "Thursday, December 31", in the device's own timezone. */
export function formatDay(date: Date) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(date);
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
