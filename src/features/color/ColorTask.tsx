import { Link } from 'react-router';
import buttonStyles from '../../components/Button.module.css';
import { formatDay, fromDay } from '../../lib/dates';
import styles from './Color.module.css';
import { useMercy } from '../gate/useMercy';
import { moodOf } from './moods';
import { useColorToday, useColorYear } from './useColor';

/** The evening task on Today. It is crossed out once the day has its color. */
export function ColorTask({ day }: { day: string }) {
  const today = useColorToday().data;
  const mercy = useMercy().data;
  const entries = useColorYear(day.slice(0, 4)).data;
  if (!today?.started) return null;
  const entry = entries?.find((e) => e.day === day);
  const mood = entry && moodOf(entry.mood);
  const due = today.due;

  return (
    <div className={styles.task} data-due={due ? '' : undefined}>
      <span className={styles.check} style={{ background: mood?.color }} aria-hidden="true">
        {mood && (
          <svg viewBox="0 0 24 24">
            <path d="m5 13 4.5 4.5L19 7" />
          </svg>
        )}
      </span>
      <div>
        <h2>{mood ? <s>My Year in Color</s> : 'My Year in Color'}</h2>
        <p>
          {mood
            ? `Done · ${mood.name}`
            : due && mercy
              ? 'Your apps wait for it again at midnight'
              : due === day
                ? 'Everything waits until you do this'
                : due
                  ? `${formatDay(fromDay(due))} is missing, and everything waits for it`
                  : 'Opens at 21:00'}
        </p>
      </div>
      <Link to="/color" className={buttonStyles.pill} aria-label={`${due ? 'Color it' : 'See'}: My Year in Color`}>
        {due ? 'Color it' : 'See'}
      </Link>
    </div>
  );
}
