/** 754000 milliseconds becomes "12:34", and long timers "1:02:03". */
export function formatTimeLeft(ms: number) {
  // Rounded up, so "0:00" appears only when the time is really over.
  const total = Math.max(0, Math.ceil(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = two(total % 60);
  return hours > 0 ? `${hours}:${two(minutes)}:${seconds}` : `${minutes}:${seconds}`;
}
