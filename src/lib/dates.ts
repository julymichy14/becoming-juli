/** "Thursday, December 31", in the device's own timezone. */
export function formatDay(date: Date) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(date);
}
