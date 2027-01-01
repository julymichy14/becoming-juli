import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import formStyles from '../habits/HabitForm.module.css';
import { describeChangeError } from '../habits/useChange';
import { useCompleteHabit, useTodaysHabits } from '../habits/useHabits';
import { Agenda } from './Agenda';
import { PrepareWithClaude } from './WithClaude';
import styles from './Day.module.css';
import { NoteSheet } from './NoteSheet';
import { useAddPriority, useNote, usePriorities } from './useDay';

/** What matters today, and one free sheet. The Morning Brief is finished here. */
export function DayPage() {
  const today = useTodaysHabits();
  const day = today.data?.day;
  const priorities = usePriorities(day);

  return (
    <Page name="My day" heading="What matters today" note="a few things, not everything" flower="daisy">
      {today.data && priorities.data ? (
        <>
          <Agenda title="Your priorities" priorities={priorities.data} canRemove />
          <AddPriority day={today.data.day} />
          <PrepareWithClaude day={today.data.day} priorities={priorities.data} />
          {today.data.habits
            .filter((habit) => habit.verification === 'plan' && !habit.completed_at)
            .map((habit) => (
              <FinishPlan
                key={habit.habit_id}
                id={habit.habit_id}
                name={habit.name}
                day={today.data.day}
                ready={priorities.data.length > 0}
              />
            ))}
          <Sheet key={day} day={today.data.day} />
          <RowLink to="/day/evening" title="Look back on today" detail="What you did, and what moves to tomorrow." />
        </>
      ) : (
        <QueryNotice query={today.data ? priorities : today} />
      )}
    </Page>
  );
}

function AddPriority({ day }: { day: string }) {
  const add = useAddPriority();
  // The id stays with its words, so a retry after a lost reply adds them once
  const [draft, setDraft] = useState(() => ({ id: crypto.randomUUID() as string, words: '' }));
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.words.trim()) return;
    setError('');
    // Empty at once, not after saving: by then you may be writing the next one
    setDraft({ id: crypto.randomUUID(), words: '' });
    try {
      await add.mutateAsync({ ...draft, day });
    } catch (e) {
      setDraft((now) => (now.words.trim() ? now : draft));
      setError(`“${draft.words.trim()}”: ${describeChangeError(e)}`);
    }
  }

  return (
    <form className={styles.add} onSubmit={submit}>
      <Field
        label="Add a priority"
        maxLength={200}
        autoComplete="off"
        enterKeyHint="done"
        value={draft.words}
        onChange={(event) => setDraft({ ...draft, words: event.target.value })}
      />
      <Button type="submit" variant="pill">
        Add
      </Button>
      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
    </form>
  );
}

function FinishPlan({ id, name, day, ready }: { id: string; name: string; day: string; ready: boolean }) {
  const complete = useCompleteHabit();
  const [error, setError] = useState('');
  return (
    <div className={styles.finish}>
      {ready ? (
        <Button
          onClick={() => {
            setError('');
            complete.mutateAsync({ id, day }).catch((e: unknown) => setError(describeChangeError(e)));
          }}
        >
          {complete.isPending ? 'Saving' : `Finish ${name}`}
        </Button>
      ) : (
        <p>Write at least one priority to finish {name}.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function Sheet({ day }: { day: string }) {
  const note = useNote(day);
  return note.data === undefined ? <QueryNotice query={note} /> : <NoteSheet day={day} note={note.data} />;
}
