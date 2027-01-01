import { Link } from 'react-router';
import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import { formatWeek } from '../../lib/dates';
import { Bouquet } from './Bouquet';
import styles from './Growth.module.css';
import { totals, useLetters } from './useLetters';

export function GrowthPage() {
  const letters = useLetters();
  const weeks = letters.data ?? [];

  return (
    <Page name="Growth" heading="Look back without keeping score" note="a bouquet for every week" flower="sunflower">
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
                    {done > 0 && <small>{done === 1 ? '1 bloom' : `${done} blooms`}</small>}
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className={styles.small}>A new one opens every Sunday at 18:00.</p>
        </>
      )}
      <RowLink to="/journal" title="Journal" detail="Read or write reflections." />
    </Page>
  );
}
