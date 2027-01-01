import { Link } from 'react-router';
import buttonStyles from '../../components/Button.module.css';
import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';
import { RowLink } from '../../components/RowLink';
import { Plant } from '../../components/Plant';
import { QueryNotice } from '../../components/QueryNotice';
import styles from './HabitsPage.module.css';
import { starts } from './starts';
import { describePlan, describeNext } from './schedule';
import { plantKind, useHabits, useNextDays, type HabitStatus } from './useHabits';

const groups: { status: HabitStatus; title: string }[] = [
  { status: 'active', title: 'Growing now' },
  { status: 'paused', title: 'Paused' },
  { status: 'archived', title: 'Archived' },
];

export function HabitsPage() {
  const habits = useHabits();
  const next = useNextDays().data;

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
                              describePlan(habit),
                              status === 'active' && describeNext(next?.get(habit.id)),
                              `${habit.duration_minutes} min`,
                              habit.required ? 'Required' : 'Optional',
                              habit.category,
                              habit.hold_from && `Holds from ${habit.hold_from.slice(0, 5)}`,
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
          {starts
            .filter(({ taken }) => !habits.data.some(taken))
            .map(({ key, title, detail }) => (
              <RowLink key={key} to={`/habits/new?start=${key}`} title={title} detail={detail} />
            ))}
        </>
      )}
    </Page>
  );
}
