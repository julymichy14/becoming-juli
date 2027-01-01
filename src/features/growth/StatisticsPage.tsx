import { Link, useParams } from 'react-router';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { formatDay, formatWeek, fromDay } from '../../lib/dates';
import { useBreaks } from '../breaks/useBreaks';
import { moods } from '../color/moods';
import { useColorYear } from '../color/useColor';
import { formatMonth } from './blooms';
import styles from './Growth.module.css';
import { habitStatistics, moodStatistics, type Peak, type Period, type Run } from './statistics';
import { useDayTotals, useMonthTotals } from './useHerbarium';
import { NoYear } from './YearPage';

export function StatisticsPage() {
  const { year = '' } = useParams();
  return /^20\d\d$/.test(year) ? <Statistics key={year} year={year} /> : <NoYear />;
}

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const weekdays = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

function Statistics({ year }: { year: string }) {
  const totals = useDayTotals(year);
  const months = useMonthTotals(year);
  const colors = useColorYear(year);
  const nextColors = useColorYear(String(Number(year) + 1)); // a week can go on into January
  const today = useBreaks().data?.day;
  const title = `${year} in statistics`;

  const waiting = [totals, months, colors, nextColors].find((query) => !query.data);
  if (waiting || !totals.data || !months.data || !colors.data || !nextColors.data || !today) {
    return (
      <Page name={title} heading={title}>
        {waiting && <QueryNotice query={waiting} />}
      </Page>
    );
  }

  const habits = habitStatistics(totals.data, year, today);
  const most = (key: 'used' | 'earned') => {
    const top = months.data.reduce((a, b) => (b[key] > a[key] ? b : a));
    return top[key] > 0 ? { month: `${year}-${String(top.month).padStart(2, '0')}`, minutes: top[key] } : undefined;
  };
  const used = most('used');
  const earned = most('earned');
  const allColors = [...colors.data, ...nextColors.data];
  const moodRows = moods.map((mood) => ({ ...mood, ...moodStatistics(allColors, mood.id, year) }));
  const mostDays = Math.max(1, ...moodRows.map((mood) => mood.count));

  return (
    <Page name={title} heading={title} note={today.startsWith(year) ? 'so far' : 'the whole year'} flower="wildflowers">
      <section>
        <h2 className={styles.title}>Your habits</h2>
        <dl className={styles.facts}>
          <PeriodFact name="Best week" period={habits.week.best} label={formatWeek} to={(week) => `/growth/${week}`} />
          <PeriodFact
            name="Hardest week"
            period={habits.week.hardest}
            label={formatWeek}
            to={(week) => `/growth/${week}`}
          />
          <PeriodFact name="Best month" period={habits.month.best} label={formatMonth} to={toMonth} />
          <PeriodFact name="Hardest month" period={habits.month.hardest} label={formatMonth} to={toMonth} />
          <PeriodFact
            name="Easiest day of the week"
            period={habits.weekday.best}
            label={(n) => weekdays[Number(n)] ?? ''}
          />
          <PeriodFact
            name="Hardest day of the week"
            period={habits.weekday.hardest}
            label={(n) => weekdays[Number(n)] ?? ''}
          />
          <RunFact name="Longest streak" run={habits.streak} detail="with at least one bloom" />
          <RunFact name="Longest time without a bloom" run={habits.pause} detail="with habits planned" />
        </dl>
        {!habits.week.best && (
          <p className={styles.small}>Best and hardest appear when there are two finished weeks that differ.</p>
        )}
        <p className={styles.small}>
          Compared by how many planned habits you finished. Rest days, vacations and paused habits do not count, so they
          never make a week look hard.
        </p>
      </section>

      <section className={styles.section}>
        <h2>Your colors</h2>
        {colors.data.length === 0 && <p>They appear here with your first day in My Year in Color.</p>}
        <dl className={styles.facts}>
          {moodRows
            .filter((mood) => mood.count > 0)
            .map(({ id, name, color, count: days, week, month }) => (
              <div key={id}>
                <dt>{name}</dt>
                <dd>{count(days, 'day')}</dd>
                <dd className={styles.moodBar} aria-hidden="true">
                  <span style={{ width: `${(100 * days) / mostDays}%`, background: color }} />
                </dd>
                {week && <PeakLine name={`Most ${name.toLowerCase()} week`} peak={week} label={formatWeek} />}
                {month && <PeakLine name={`Most ${name.toLowerCase()} month`} peak={month} label={formatMonth} />}
              </div>
            ))}
        </dl>
      </section>

      {(earned || used) && (
        <section className={styles.section}>
          <h2>Your minutes</h2>
          <dl className={styles.facts}>
            {earned && <MinutesFact name="Most earned" {...earned} />}
            {used && <MinutesFact name="Most used for apps" {...used} />}
          </dl>
        </section>
      )}
      <div className={styles.save}>
        <Link to={`/growth/year/${year}`}>{year} in bloom</Link>
        <Link to="/growth">Back to Growth</Link>
      </div>
    </Page>
  );
}

const toMonth = (month: string) => `/growth/month/${month}`;

type PeriodProps = { name: string; period?: Period; label: (start: string) => string; to?: (start: string) => string };

function PeriodFact({ name, period, label, to }: PeriodProps) {
  if (!period) return null;
  const { start, done, planned } = period;
  return (
    <div>
      <dt>{name}</dt>
      <dd className={styles.fact}>{to ? <Link to={to(start)}>{label(start)}</Link> : label(start)}</dd>
      <dd>
        {done} of {planned} habits, {Math.round((100 * done) / planned)}%
      </dd>
    </div>
  );
}

function RunFact({ name, run, detail }: { name: string; run?: Run; detail: string }) {
  if (!run) return null;
  const first = formatDay(fromDay(run.from));
  return (
    <div>
      <dt>{name}</dt>
      <dd className={styles.fact}>{count(run.days, 'day')}</dd>
      <dd>
        {run.from === run.to ? first : `${first} to ${formatDay(fromDay(run.to))}`}, {detail}
      </dd>
    </div>
  );
}

function PeakLine({ name, peak, label }: { name: string; peak: Peak; label: (start: string) => string }) {
  return (
    <dd>
      {name}: {label(peak.start)}, {count(peak.count, 'day')}
      {peak.others > 0 && ` (and ${peak.others} more like it)`}
    </dd>
  );
}

function MinutesFact({ name, month, minutes }: { name: string; month: string; minutes: number }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd className={styles.fact}>{formatMonth(month)}</dd>
      <dd>{minutes} min</dd>
    </div>
  );
}
