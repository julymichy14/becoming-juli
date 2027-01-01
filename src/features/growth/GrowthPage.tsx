import { Link } from 'react-router';
import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';
import { Plant } from '../../components/Plant';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import { formatWeek } from '../../lib/dates';
import { useBreaks } from '../breaks/useBreaks';
import { bloomCount, byHabit, formatMonth, inWords } from './blooms';
import { Bouquet } from './Bouquet';
import styles from './Growth.module.css';
import { useBloomYear } from './useHerbarium';
import { totals, useLetters } from './useLetters';

export function GrowthPage() {
  const letters = useLetters();
  const weeks = (letters.data ?? []).slice(0, 6);
  const day = useBreaks().data?.day;

  return (
    <Page name="Growth" heading="Look back without keeping score" note="your herbarium" flower="sunflower">
      {!letters.data && <QueryNotice query={letters} />}
      {letters.data && weeks.length === 0 && (
        <EmptyState plant="lavender">
          <p>Your first Sunday Letter opens on Sunday at 18:00, with a bouquet of the habits you finished.</p>
          <p>Rest days and vacations never count against you.</p>
        </EmptyState>
      )}
      {weeks.length > 0 && (
        <>
          <h2 className={styles.title}>Your Sunday Letters</h2>
          <ul className={styles.cards}>
            {weeks.map((week) => {
              const { done } = totals(week);
              return (
                <li key={week.week}>
                  <Link to={`/growth/${week.week}`}>
                    {done > 0 ? <Bouquet week={week} /> : <span className={styles.quiet}>A quiet week</span>}
                    <span className={styles.hand}>{formatWeek(week.week)}</span>
                    {done > 0 && <small>{inWords(done)}</small>}
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className={styles.small}>A new one opens every Sunday at 18:00. Older ones are in their month.</p>
        </>
      )}
      {day && <LookBack day={day} />}
    </Page>
  );
}

function LookBack({ day }: { day: string }) {
  const year = day.slice(0, 4);
  const month = day.slice(0, 7);
  const blooms = useBloomYear(year);
  if (!blooms.data) return <QueryNotice query={blooms} />;
  const thisMonth = bloomCount(blooms.data.filter((bloom) => bloom.day.startsWith(month)));
  const grown = byHabit(blooms.data);

  return (
    <>
      <RowLink
        to={`/growth/month/${month}`}
        title={formatMonth(month)}
        detail={`Day by day. So far ${inWords(thisMonth)}.`}
      />
      <RowLink
        to={`/growth/year/${year}`}
        title={`${year} in bloom`}
        detail={`Your whole year. So far ${inWords(bloomCount(blooms.data))}.`}
      />
      <RowLink to="/growth/milestones" title="Milestones" detail="Your first bloom, your tenth, and on." />
      {grown.length > 0 && (
        <section className={styles.section}>
          <h2>Your plants this year</h2>
          <ul className={styles.plants}>
            {grown.map(({ habit_id, name, plant, count }) => (
              <li key={habit_id}>
                <Link to={`/growth/habit/${habit_id}`}>
                  <Plant kind={plant} stage="bloom" />
                  <span>
                    {name}
                    <small>{count === 1 ? 'Bloomed once' : `Bloomed ${count} times`}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
