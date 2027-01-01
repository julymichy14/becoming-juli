import { Link, useParams } from 'react-router';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import { formatDay, formatWeek, fromDay } from '../../lib/dates';
import { plantKind } from '../habits/useHabits';
import { inWords } from './blooms';
import styles from './Growth.module.css';
import { useHabitStory } from './useHerbarium';

const isId = (text: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(text);

export function HabitStoryPage() {
  const { id = '' } = useParams();
  return isId(id) ? <Story id={id} /> : <NoStory />;
}

function NoStory() {
  return (
    <Page name="Habit story" heading="This habit has no story yet" flower="fern">
      <RowLink to="/growth" title="Growth" detail="Back to your herbarium." />
    </Page>
  );
}

function Story({ id }: { id: string }) {
  const story = useHabitStory(id);
  if (!story.data) {
    return (
      <Page name="Habit story" heading="Habit story">
        <QueryNotice query={story} />
      </Page>
    );
  }
  const [newest] = story.data;
  if (!newest) return <NoStory />;
  const weeks = story.data;

  return (
    <Page
      name="Habit story"
      heading={newest.name}
      note={newest.total > 0 ? inWords(newest.total) : 'still a seed'}
      flower={plantKind(newest.plant)}
    >
      {newest.total > 0 && (
        <p className={styles.letter}>
          First bloom: {formatDay(fromDay(newest.first_day))}, {newest.first_day.slice(0, 4)}.
        </p>
      )}
      <section className={styles.section}>
        <h2>Week by week</h2>
        <Weeks weeks={weeks.slice(0, 12)} />
        {weeks.length > 12 && (
          <details className={styles.older}>
            <summary>Older weeks</summary>
            <Weeks weeks={weeks.slice(12)} />
          </details>
        )}
        <p className={styles.small}>Rest days, vacations and paused days are not counted.</p>
      </section>
      <div className={styles.save}>
        <Link to="/growth">Back to Growth</Link>
      </div>
    </Page>
  );
}

function Weeks({ weeks }: { weeks: { week: string; planned: number; done: number }[] }) {
  return (
    <ul className={styles.counts}>
      {weeks.map(({ week, planned, done }) => (
        <li key={week}>
          <span>{formatWeek(week)}</span>
          <span>
            {done} of {planned}
          </span>
          <span className={styles.bar} aria-hidden="true">
            <span style={{ width: `${(100 * done) / Math.max(1, planned)}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
