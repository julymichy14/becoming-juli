import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button } from '../../components/Button';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import styles from './EditHabitPage.module.css';
import { HabitForm } from './HabitForm';
import { plantKind, useDeleteHabit, useHabits, useSetHabitStatus, type Habit, type HabitStatus } from './useHabits';
import { describeChangeError } from './useChange';

export function EditHabitPage() {
  const { id } = useParams();
  const habits = useHabits();
  const habit = habits.data?.find((h) => h.id === id);

  return (
    <Page name="Edit habit" heading={habit?.name ?? 'Edit habit'} flower={habit ? plantKind(habit.plant) : undefined}>
      {/* Wait for the newest version, or saving could undo a change made on another device. */}
      {habit && habits.isFetchedAfterMount ? (
        <>
          <HabitForm key={habit.id} habit={habit} />
          <HabitActions habit={habit} />
        </>
      ) : habits.data && habits.isFetchedAfterMount ? (
        <RowLink to="/habits" title="Back to your habits" detail="This habit is no longer here." />
      ) : (
        <QueryNotice query={habits} />
      )}
    </Page>
  );
}

/** Pause, archive and delete. Only deleting asks twice, because only deleting cannot be undone. */
function HabitActions({ habit }: { habit: Habit }) {
  const navigate = useNavigate();
  const setStatus = useSetHabitStatus();
  const remove = useDeleteHabit();
  const [confirming, setConfirming] = useState<boolean>(); // undefined until first asked
  const [error, setError] = useState('');

  async function run(change: () => Promise<void>) {
    if (setStatus.isPending || remove.isPending) return; // ignore a double tap
    setError('');
    try {
      await change();
      await navigate('/habits');
    } catch (e) {
      setError(describeChangeError(e));
    }
  }
  const setTo = (status: HabitStatus) => () => run(() => setStatus.mutateAsync({ id: habit.id, status }));

  return (
    <section className={styles.actions}>
      <h2>Rest or remove</h2>
      {habit.status === 'active' ? (
        <div>
          <Button variant="quiet" onClick={setTo('paused')}>
            Pause this habit
          </Button>
          <p>It leaves Today until you resume it. Paused days are not counted as missed.</p>
        </div>
      ) : (
        <div>
          <Button variant="quiet" onClick={setTo('active')}>
            {habit.status === 'paused' ? 'Resume this habit' : 'Bring this habit back'}
          </Button>
          <p>It returns to Today on its scheduled days.</p>
        </div>
      )}
      {habit.status !== 'archived' && (
        <div>
          <Button variant="quiet" onClick={setTo('archived')}>
            Archive this habit
          </Button>
          <p>Puts it away and keeps its history.</p>
        </div>
      )}
      {confirming ? (
        <div>
          <p className={styles.warning}>
            Delete {habit.name}, with its days and everything you wrote about it? This cannot be undone. The flowers it
            grew stay in your herbarium.
          </p>
          <div className={styles.choice}>
            {/* The pressed button just disappeared, so move focus on purpose, to the safe choice. */}
            {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
            <Button variant="quiet" autoFocus onClick={() => setConfirming(false)}>
              Keep it
            </Button>
            <Button variant="quiet" onClick={() => run(() => remove.mutateAsync(habit.id))}>
              Delete forever
            </Button>
          </div>
        </div>
      ) : (
        <div>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus -- only after "Keep it", to return focus here */}
          <Button variant="quiet" autoFocus={confirming === false} onClick={() => setConfirming(true)}>
            Delete this habit
          </Button>
          <p>Removes it and its reflections. Its flowers stay in Growth.</p>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
