import { formatDay, fromDay } from '../../lib/dates';
import type { Entry } from './useWallet';
import styles from './WalletPage.module.css';

const signed = (minutes: number) => `${minutes > 0 ? '+' : '−'}${Math.abs(minutes)} min`;
const sum = (entries: Entry[], ...kinds: string[]) =>
  entries.filter(({ kind }) => kinds.includes(kind)).reduce((total, { minutes }) => total + minutes, 0);

/** The wallet's lines, one fold for each day. Today is open. */
export function Changes({ entries, today }: { entries: Entry[]; today: string }) {
  const days = [...new Set(entries.map(({ day }) => day))].slice(0, 7);
  if (days.length === 0) return null;
  return (
    <section className={styles.section}>
      <h2>Latest changes</h2>
      {days.map((day) => {
        const lines = entries.filter((entry) => entry.day === day);
        return (
          <details key={day} className={styles.day} open={day === today}>
            <summary>
              <span>{day === today ? 'Today' : formatDay(fromDay(day))}</span>
              <small>
                {sum(lines, 'earned', 'reversed')} earned, {-sum(lines, 'spent', 'refunded')} used
              </small>
            </summary>
            <ul className={styles.list}>
              {lines.map((entry) => (
                <li key={entry.id}>
                  <span>{describe(entry)}</span>
                  <span className={styles.minutes}>{signed(entry.minutes)}</span>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </section>
  );
}

function describe({ kind, label }: Entry) {
  switch (kind) {
    case 'reversed':
      return `${label}, undone`;
    case 'spent':
      return label || 'Social media';
    case 'refunded':
      return `${label || 'Social media'}, ended early`;
    case 'expired':
      return 'More than carries over';
    default:
      return label;
  }
}
