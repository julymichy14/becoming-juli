import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { TextArea } from '../../components/Field';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import formStyles from '../habits/HabitForm.module.css';
import { describeChangeError } from '../habits/useChange';
import { useCompleteHabit, useTodaysHabits, type HabitDay } from '../habits/useHabits';
import { Agenda } from './Agenda';
import { TalkWithClaude } from './WithClaude';
import styles from './Day.module.css';
import { useMovePriorities, useNote, usePriorities, type Priority } from './useDay';

/** Looking back: what was done, the notes, and what moves to tomorrow. The Evening Debrief is finished here. */
export function EveningPage() {
  const today = useTodaysHabits();
  const day = today.data?.day;
  const priorities = usePriorities(day);
  const reviews = today.data?.habits.filter((habit) => habit.verification === 'review') ?? [];
  const review = reviews.find((habit) => !habit.completed_at);

  return (
    <Page name="Look back" heading="How was today?" note="before it becomes tomorrow" flower="poppy">
      {today.data && priorities.data ? (
        <>
          <Agenda title="Your priorities" priorities={priorities.data} />
          <Words day={today.data.day} />
          <TalkWithClaude day={today.data.day} priorities={priorities.data} />
          {review ? (
            <Review key={review.habit_id} habit={review} day={today.data.day} priorities={priorities.data} />
          ) : reviews.length > 0 ? (
            <section className={styles.sheet}>
              <h2>Done for today</h2>
              {reviews.map((habit) => (
                <p key={habit.habit_id} className={styles.words}>
                  {habit.reflection}
                </p>
              ))}
            </section>
          ) : (
            <RowLink
              to="/habits/new?start=evening"
              title="Make it a habit"
              detail="An Evening Debrief that asks for a few words, at the time you choose."
            />
          )}
        </>
      ) : (
        <QueryNotice query={today.data ? priorities : today} />
      )}
    </Page>
  );
}

/** The sheet of the day, to read while you look back. */
function Words({ day }: { day: string }) {
  const note = useNote(day).data;
  if (!note?.body.trim()) return null;
  return (
    <section className={styles.sheet}>
      <h2>Notes of the day</h2>
      <p className={styles.words}>{note.body}</p>
    </section>
  );
}

function Review({ habit, day, priorities }: { habit: HabitDay; day: string; priorities: Priority[] }) {
  const navigate = useNavigate();
  const move = useMovePriorities();
  const complete = useCompleteHabit();
  const [words, setWords] = useState(habit.reflection ?? '');
  const [staying, setStaying] = useState<string[]>([]); // everything open moves, except these
  const [error, setError] = useState('');
  const open = priorities.filter((priority) => !priority.done_at);
  const saving = move.isPending || complete.isPending;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!words.trim()) return setError('Write a few words first.');
    setError('');
    try {
      await move.mutateAsync({ day, ids: open.map(({ id }) => id).filter((id) => !staying.includes(id)) });
      await complete.mutateAsync({ id: habit.habit_id, day, reflection: words });
      await navigate('/today');
    } catch (e) {
      setError(describeChangeError(e));
    }
  }

  return (
    <form className={formStyles.form} onSubmit={submit}>
      {open.length > 0 && (
        <fieldset className={formStyles.group}>
          <legend>Move to tomorrow</legend>
          {open.map(({ id, words: priority }) => (
            <label key={id} className={formStyles.option}>
              <input
                type="checkbox"
                checked={!staying.includes(id)}
                onChange={(event) =>
                  setStaying(event.target.checked ? staying.filter((other) => other !== id) : [...staying, id])
                }
              />
              <span>{priority}</span>
            </label>
          ))}
        </fieldset>
      )}
      <TextArea
        label="What did you get done, and how was it?"
        maxLength={2000}
        value={words}
        onChange={(event) => setWords(event.target.value)}
      />
      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
      <Button type="submit">{saving ? 'Saving' : `Finish ${habit.name}`}</Button>
    </form>
  );
}
