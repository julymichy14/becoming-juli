import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { formatDay, formatWeek, fromDay } from '../../lib/dates';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authStore';
import styles from './UsageChart.module.css';
import { compare, toWeeks, wholeWeek } from './usage';
import walletStyles from './WalletPage.module.css';

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const shortDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

type Bar = { key: string; label: string; fullLabel: string; minutes: number | null; now: boolean };

/** The minutes you set aside, for each day of a week or for the last eight weeks. */
export function UsageChart() {
  const { user } = useAuth();
  const usage = useQuery({
    queryKey: ['today', user?.id, 'usage'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('used_by_day');
      if (error) throw error;
      return data;
    },
  });
  const [view, setView] = useState<'days' | 'weeks'>('days');
  const [back, setBack] = useState(0); // how many weeks ago

  const weeks = toWeeks(usage.data ?? []);
  const last = weeks.length - 1;
  const week = weeks[last - back];
  if (!week || weeks.every(({ minutes }) => minutes === 0)) return null;
  const today = weeks[last]?.days.at(-1)?.day;

  const bars: Bar[] =
    view === 'days'
      ? wholeWeek(week).map(({ day, minutes }) => ({
          key: day,
          label: weekday.format(fromDay(day)),
          fullLabel: formatDay(fromDay(day)),
          minutes,
          now: day === today,
        }))
      : weeks.map(({ monday, minutes }, i) => ({
          key: monday,
          label: shortDay.format(fromDay(monday)).replace(' ', '\n'), // the month above the day, or a phone has no room
          fullLabel: formatWeek(monday),
          minutes,
          now: i === last,
        }));
  const most = Math.max(1, ...bars.map(({ minutes }) => minutes ?? 0));

  return (
    <section className={`${walletStyles.section} ${styles.whole}`}>
      <h2>Minutes you used</h2>
      <div className={`${walletStyles.chips} ${styles.choice}`} role="group" aria-label="Compare">
        <label className={walletStyles.chip}>
          <input type="radio" name="usage" checked={view === 'days'} onChange={() => setView('days')} />
          Days
        </label>
        <label className={walletStyles.chip}>
          <input type="radio" name="usage" checked={view === 'weeks'} onChange={() => setView('weeks')} />
          Weeks
        </label>
      </div>
      {view === 'days' && (
        <div className={styles.week}>
          <Button variant="quiet" disabled={back >= last} onClick={() => setBack(back + 1)}>
            Earlier
          </Button>
          <p aria-live="polite">{back === 0 ? 'This week' : formatWeek(week.monday)}</p>
          <Button variant="quiet" disabled={back === 0} onClick={() => setBack(back - 1)}>
            Later
          </Button>
        </div>
      )}
      {/* Every bar has its number, so nothing depends on seeing its height. */}
      <ol className={styles.bars}>
        {bars.map(({ key, label, fullLabel, minutes, now }) => (
          <li key={key} data-now={now || undefined}>
            <span className={styles.label} aria-hidden="true">
              {label}
            </span>
            <span className={styles.srOnly}>
              {fullLabel}: {minutes === null ? 'still to come' : `${minutes} minutes`}
            </span>
            <span className={styles.track} aria-hidden="true">
              <span className={styles.number}>{minutes}</span>
              <span className={styles.bar} style={{ height: `${(82 * (minutes ?? 0)) / most}%` }} />
            </span>
          </li>
        ))}
      </ol>
      {view === 'days' ? (
        <p>
          <strong>{week.minutes} min</strong> {back === 0 ? 'so far this week' : 'in this week'}.{' '}
          {compare(week, weeks[last - back - 1])}
        </p>
      ) : (
        <p>Each bar is a week, named after its Monday. The last one is this week, so it can still grow.</p>
      )}
      <p className={walletStyles.promise}>
        This counts the minutes you set aside in sessions. It cannot see how long you were really in an app.
      </p>
    </section>
  );
}
