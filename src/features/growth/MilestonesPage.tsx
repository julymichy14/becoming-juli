import { Link } from 'react-router';
import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { formatDay, fromDay } from '../../lib/dates';
import { ordinal } from './blooms';
import styles from './Growth.module.css';
import { useMilestones } from './useHerbarium';

const names: Record<string, { one: string; title: string }> = {
  bloom: { one: 'bloom', title: 'Blooms' },
  color: { one: 'day in color', title: 'Days in color' },
  page: { one: 'journal page', title: 'Journal pages' },
};

export function MilestonesPage() {
  const milestones = useMilestones();
  return (
    <Page name="Milestones" heading="Milestones" note="pressed between the pages" flower="peony">
      {!milestones.data && <QueryNotice query={milestones} />}
      {milestones.data?.length === 0 && (
        <EmptyState plant="olive">
          <p>Finish a habit, and your first bloom is kept here with its date.</p>
        </EmptyState>
      )}
      {milestones.data?.map(({ kind, total, next, reached }) => {
        const { one, title } = names[kind] ?? { one: kind, title: kind };
        return (
          <section key={kind} className={styles.section}>
            <h2>{title}</h2>
            <ul className={styles.counts}>
              {reached.map(({ number, day }) => (
                <li key={number}>
                  <span>
                    <span className={styles.hand}>
                      {number === 1 ? `Your first ${one}` : `Your ${ordinal(number)} ${one}`}
                    </span>
                    <small>
                      {formatDay(fromDay(day))}, {day.slice(0, 4)}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
            <p className={styles.small}>
              {total} so far.{next ? ` The next one here is number ${next}, whenever it comes.` : ''}
            </p>
          </section>
        );
      })}
      <div className={styles.save}>
        <Link to="/growth">Back to Growth</Link>
      </div>
    </Page>
  );
}
