import { Link } from 'react-router';
import buttonStyles from '../../components/Button.module.css';
import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';
import { Plant } from '../../components/Plant';
import { QueryNotice } from '../../components/QueryNotice';
import styles from './HabitsPage.module.css';
import { describeDays } from './schedule';
import { plantKind, useHabits, type HabitStatus } from './useHabits';

const groups: { status: HabitStatus; title: string }[] = [
  { status: 'active', title: 'Growing now' },
  { status: 'paused', title: 'Paused' },
  { status: 'archived', title: 'Archived' },
];

export function HabitsPage() {
  const habits = useHabits();

  return (
    <Page name="Habits" heading="Habits that are entirely yours" note="what you are growing" flower="olive">
      {!habits.data ? (
        <QueryNotice query={habits} />
      ) : (
        <>
          {habits.data.length === 0 && (
            <EmptyState plant="fern">
              <p>Nothing is chosen for you. You decide the name, the days, how long it takes and what it earns.</p>
            </EmptyState>
          )}
          {groups.map(({ status, title }) => {
            const group = habits.data.filter((habit) => habit.status === status);
            if (group.length === 0) return null;
            return (
              <section key={status} className={styles.group}>
                <h2>{title}</h2>
                <ul className={styles.list}>
                  {group.map((habit) => (
                    <li key={habit.id}>
                      <Link to={`/habits/${habit.id}`} className={styles.habit}>
                        <Plant
                          kind={plantKind(habit.plant)}
                          stage={status === 'active' ? 'bloom' : 'bud'}
                          className={styles.plant}
                        />
                        <span>
                          <span className={styles.name}>{habit.name}</span>
                          <span className={styles.detail}>
                            {[
                              describeDays(habit.weekdays),
                              `${habit.duration_minutes} min`,
                              habit.required ? 'Required' : 'Optional',
                              habit.category,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <Link to="/habits/new" className={`${buttonStyles.main} ${styles.add}`}>
            Add a habit
          </Link>
        </>
      )}
    </Page>
  );
}
