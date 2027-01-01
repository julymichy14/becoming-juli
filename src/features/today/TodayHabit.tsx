import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { TextArea } from '../../components/Field';
import { Plant } from '../../components/Plant';
import { growthStage } from '../../lib/flora';
import { TimeLeft } from '../focus/TimeLeft';
import { useMsLeft, useStartTimer, type FocusTimer } from '../focus/useFocusTimer';
import { describeChangeError } from '../habits/useChange';
import { plantKind, useCompleteHabit, useUndoCompletion, type HabitDay } from '../habits/useHabits';
import type { RowNote } from './TodayPage';
import styles from './TodayPage.module.css';

type Props = {
  habit: HabitDay;
  day: string;
  /** The timer, when it is this habit's. */
  timer: FocusTimer | null;
  note?: RowNote;
  onNote: (change: Partial<RowNote>) => void;
};

export function TodayHabit({ habit, day, timer, note, onNote }: Props) {
  const complete = useCompleteHabit();
  const undo = useUndoCompletion();
  const start = useStartTimer();
  const navigate = useNavigate();
  const [writing, setWriting] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  const msLeft = useMsLeft(timer ?? { endsAt: null, msLeft: 0 });

  const id = habit.habit_id;
  const done = habit.completed_at !== null;
  const needsWords = habit.verification === 'reflection';
  const saving = complete.isPending || undo.isPending || start.isPending;
  const words = note?.draft ?? habit.reflection ?? '';
  const needsTimer = habit.verification === 'timer';
  const action = done
    ? 'Undo'
    : timer
      ? 'Open timer'
      : needsTimer
        ? 'Start timer'
        : needsWords
          ? 'Write about it'
          : 'Mark done';

  /** Returns whether it was saved. */
  async function run(change: () => Promise<void>) {
    if (saving) return false;
    onNote({ problem: undefined });
    try {
      await change();
      return true;
    } catch (error) {
      onNote({ problem: describeChangeError(error) });
      return false;
    }
  }

  async function press() {
    if (done) await run(() => undo.mutateAsync({ id, day }));
    else if (timer || needsTimer) {
      const started = timer || (await run(() => start.mutateAsync({ id, day })));
      // On a slow connection you may have left this page already; then stay where you are.
      if (started && button.current) await navigate(`/focus/${id}/${day}`);
    } else if (needsWords) setWriting(!writing);
    else await run(() => complete.mutateAsync({ id, day }));
  }

  async function saveReflection(event: FormEvent) {
    event.preventDefault();
    if (!(await run(() => complete.mutateAsync({ id, day, reflection: words })))) return;
    onNote({ draft: undefined });
    setWriting(false);
    button.current?.focus(); // the form disappears, and focus would go with it
  }

  return (
    <li className={styles.habit}>
      <Plant
        kind={plantKind(habit.plant)}
        stage={growthStage(done, timer ? 1 - msLeft / timer.targetMs : undefined)}
        className={styles.plant}
      />
      <div className={styles.text}>
        <h2>{habit.name}</h2>
        <p className={done ? styles.done : undefined}>
          {done ? 'Done' : timer ? <TimeLeft timer={timer} /> : `${habit.duration_minutes} min`}
          {!done && !habit.required && ' · Optional'}
        </p>
      </div>
      {/* One button that changes its words, so keyboard focus stays where it was. */}
      <Button
        ref={button}
        variant="pill"
        aria-label={`${action}: ${habit.name}`}
        aria-expanded={needsWords && !done ? writing : undefined}
        onClick={press}
      >
        {action}
      </Button>
      <div className={styles.more}>
        {done && habit.reflection && <p className={styles.reflection}>{habit.reflection}</p>}
        {writing && !done && (
          <form className={styles.form} onSubmit={saveReflection}>
            <TextArea
              label="How did it go?"
              maxLength={2000}
              required
              // eslint-disable-next-line jsx-a11y/no-autofocus -- it opens because you asked to write
              autoFocus
              value={words}
              onChange={(e) => onNote({ draft: e.target.value })}
            />
            <Button type="submit">{saving ? 'Saving' : 'Save and finish'}</Button>
          </form>
        )}
        {note?.problem && <p role="alert">{note.problem}</p>}
      </div>
    </li>
  );
}
