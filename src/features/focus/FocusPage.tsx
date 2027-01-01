import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '../../components/Button';
import buttonStyles from '../../components/Button.module.css';
import { Page } from '../../components/Page';
import { Plant } from '../../components/Plant';
import { QueryNotice } from '../../components/QueryNotice';
import { growthStage, type PlantKind } from '../../lib/flora';
import { formatDay, fromDay } from '../../lib/dates';
import { describeChangeError } from '../habits/useChange';
import { plantKind } from '../habits/useHabits';
import styles from './FocusPage.module.css';
import { formatTimeLeft } from './time';
import {
  useFocus,
  useMsLeft,
  usePauseTimer,
  useResumeTimer,
  useStartTimer,
  useStopTimer,
  type FocusTimer,
} from './useFocusTimer';

export function FocusPage() {
  const { id = '', day = '' } = useParams();
  const focus = useFocus(id, day);
  const start = useStartTimer();
  const [error, setError] = useState('');

  if (!focus.data) {
    return (
      <Page name="Focus" heading="Focus">
        <QueryNotice query={focus} />
      </Page>
    );
  }

  const { habit, timer, today } = focus.data;
  const backToToday = (
    <Link to="/today" className={buttonStyles.main}>
      Back to Today
    </Link>
  );

  if (timer && habit) {
    return (
      <Page name="Focus" heading={habit.name} flower={plantKind(habit.plant)}>
        <Running timer={timer} plant={plantKind(habit.plant)} offline={focus.isError || focus.isPaused} />
      </Page>
    );
  }

  if (habit?.completed_at) {
    return (
      <Page name="Focus" heading={`${habit.name} is done`} flower={plantKind(habit.plant)}>
        <div className={styles.focus}>
          <Plant kind={plantKind(habit.plant)} stage="bloom" className={styles.plant} />
          <p role="status">
            {day === today ? 'It is in bloom on Today.' : `It counts for ${formatDay(fromDay(day))}, when you began.`}
          </p>
          {backToToday}
        </div>
      </Page>
    );
  }

  const canStart = habit?.verification === 'timer' && day === today;
  return (
    <Page name="Focus" heading={habit?.name ?? 'Focus'} flower={habit ? plantKind(habit.plant) : undefined}>
      <div className={styles.focus}>
        {habit && <Plant kind={plantKind(habit.plant)} stage="seed" className={styles.plant} />}
        <p>
          {canStart ? `No timer is running. This one takes ${habit.duration_minutes} min.` : 'No timer is running.'}
        </p>
        {canStart && (
          <Button
            onClick={async () => {
              if (start.isPending) return;
              setError('');
              try {
                await start.mutateAsync({ id, day });
              } catch (e) {
                setError(describeChangeError(e));
              }
            }}
          >
            Start timer
          </Button>
        )}
        {error && <p role="alert">{error}</p>}
        {canStart ? (
          <Link to="/today" className={buttonStyles.quiet}>
            Back to Today
          </Link>
        ) : (
          backToToday
        )}
      </div>
    </Page>
  );
}

function Running({ timer, plant, offline }: { timer: FocusTimer; plant: PlantKind; offline: boolean }) {
  const msLeft = useMsLeft(timer);
  const pause = usePauseTimer();
  const resume = useResumeTimer();
  const stop = useStopTimer();
  const [confirming, setConfirming] = useState<boolean>(); // undefined until first asked
  const [error, setError] = useState('');
  const target = { id: timer.habitId, day: timer.day };
  const paused = timer.endsAt === null;

  async function run(change: typeof pause) {
    if (pause.isPending || resume.isPending || stop.isPending) return;
    setError('');
    try {
      await change.mutateAsync(target);
    } catch (e) {
      setError(describeChangeError(e));
    }
  }

  return (
    <div className={styles.focus}>
      {/* It sprouts at the start, and buds halfway. */}
      <Plant kind={plant} stage={growthStage(false, 1 - msLeft / timer.targetMs)} className={styles.plant} />
      <p role="timer" className={styles.time}>
        {formatTimeLeft(msLeft)}
      </p>
      {msLeft === 0 ? (
        <p role="status">
          {offline ? 'Time is up. This is saved as soon as the connection is back.' : 'Time is up. Saving.'}
        </p>
      ) : (
        <>
          <p>
            {paused
              ? 'Paused. It waits for you, on any device.'
              : 'You can lock your phone or close the app, and it keeps counting. No alarm will ring.'}
          </p>
          <Button onClick={() => run(paused ? resume : pause)}>{paused ? 'Resume' : 'Pause'}</Button>
          {confirming ? (
            <div>
              <p>Stop this timer? The time so far is not kept.</p>
              <div className={styles.choice}>
                {/* The pressed button just disappeared, so move focus on purpose, to the safe choice. */}
                {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
                <Button variant="quiet" autoFocus onClick={() => setConfirming(false)}>
                  Keep going
                </Button>
                <Button variant="quiet" onClick={() => run(stop)}>
                  Stop timer
                </Button>
              </div>
            </div>
          ) : (
            // eslint-disable-next-line jsx-a11y/no-autofocus -- only after "Keep going", to return focus here
            <Button variant="quiet" autoFocus={confirming === false} onClick={() => setConfirming(true)}>
              Stop without finishing
            </Button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
