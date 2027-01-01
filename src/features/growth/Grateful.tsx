import { formatDay, fromDay } from '../../lib/dates';
import type { ColorDay } from '../color/useColor';
import { formatMonth } from './blooms';
import styles from './Growth.module.css';

/** What you were grateful for, to read again. A day without one is simply not here. */
export function Grateful({ days, byMonth = false }: { days: ColorDay[]; byMonth?: boolean }) {
  const all = days.filter(({ grateful }) => grateful).sort((a, b) => a.day.localeCompare(b.day));
  if (all.length === 0) return null;
  const months = [...new Set(all.map(({ day }) => day.slice(0, 7)))];
  return (
    <section className={styles.section}>
      <h2>What I was grateful for</h2>
      <p>
        {all.length} {all.length === 1 ? 'thing' : 'things'} this {byMonth ? 'year' : 'month'}.
      </p>
      {byMonth ? (
        months.map((month) => {
          const some = all.filter(({ day }) => day.startsWith(month));
          return (
            <details key={month} className={styles.older}>
              <summary>
                {formatMonth(month)}, {some.length}
              </summary>
              <List days={some} />
            </details>
          );
        })
      ) : (
        <List days={all} />
      )}
    </section>
  );
}

const List = ({ days }: { days: ColorDay[] }) => (
  <ul className={styles.grateful}>
    {days.map(({ day, grateful }) => (
      <li key={day}>
        {grateful}
        <small>{formatDay(fromDay(day))}</small>
      </li>
    ))}
  </ul>
);
