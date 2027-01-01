import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { TextArea } from '../../components/Field';
import formStyles from '../habits/HabitForm.module.css';
import { describeChangeError } from '../habits/useChange';
import { eveningMessage, morningMessage, readPriorities } from './messages';
import styles from './Day.module.css';
import { useAddPriority, useNote, type Priority } from './useDay';

const mostPerDay = 10; // the database has the same rule

// This app never talks to Claude. You carry the words yourself, so you always see what leaves the app.

/** Shows a message, copies it, and then offers the way to Claude. */
function CopyForClaude({ message }: { message: string }) {
  const [copied, setCopied] = useState<string>();
  const [failed, setFailed] = useState(false);
  return (
    <div>
      <p className={styles.message}>{message}</p>
      <Button
        variant="pill"
        onClick={() =>
          navigator.clipboard.writeText(message).then(
            () => {
              setCopied(message);
              setFailed(false);
            },
            () => setFailed(true),
          )
        }
      >
        Copy the message
      </Button>
      <p role="status" className={styles.saved}>
        {failed
          ? 'Copying did not work. Select the message to copy it.'
          : copied === message && 'Copied. Paste it in Claude.'}
      </p>
      <a className={styles.open} href="https://claude.ai/new" target="_blank" rel="noreferrer">
        Open Claude
      </a>
    </div>
  );
}

/** The morning: ask Claude for the brief, and bring its priorities back. */
export function PrepareWithClaude({ day, priorities }: { day: string; priorities: Priority[] }) {
  return (
    <details className={styles.claude}>
      <summary>Prepare it with Claude</summary>
      <CopyForClaude message={morningMessage(priorities)} />
      <PastePriorities day={day} already={priorities.map(({ words }) => words)} />
    </details>
  );
}

function PastePriorities({ day, already }: { day: string; already: string[] }) {
  const add = useAddPriority();
  const [text, setText] = useState('');
  const [skipped, setSkipped] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const lines = readPriorities(text, already);
  const chosen = lines.filter((line) => !skipped.includes(line));
  const room = mostPerDay - already.length;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving || chosen.length === 0) return;
    if (chosen.length > room) {
      return setError(`A day has room for ${mostPerDay} priorities. Choose ${room} or fewer.`);
    }
    setError('');
    setSaving(true);
    try {
      // One after the other keeps their order. What is saved leaves this list, so trying again adds only the rest.
      for (const words of chosen) await add.mutateAsync({ id: crypto.randomUUID(), day, words });
      setText('');
      setSkipped([]);
    } catch (e) {
      setError(describeChangeError(e));
    }
    setSaving(false);
  }

  return (
    <form className={styles.paste} onSubmit={submit}>
      <TextArea
        label="Paste from Claude, one priority on each line"
        maxLength={8000}
        value={text}
        readOnly={saving}
        onChange={(event) => {
          setText(event.target.value);
          setError('');
        }}
      />
      {lines.length > 0 && (
        <fieldset className={formStyles.group}>
          <legend>Add these</legend>
          {lines.map((line) => (
            <label key={line} className={formStyles.option}>
              <input
                type="checkbox"
                checked={!skipped.includes(line)}
                onChange={(event) =>
                  setSkipped(event.target.checked ? skipped.filter((other) => other !== line) : [...skipped, line])
                }
              />
              <span>{line}</span>
            </label>
          ))}
        </fieldset>
      )}
      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
      {chosen.length > 0 && <Button type="submit">{saving ? 'Saving' : `Add ${chosen.length} to my day`}</Button>}
    </form>
  );
}

/** The evening: what was done and what is open. The notes stay here unless you tick them. */
export function TalkWithClaude({ day, priorities }: { day: string; priorities: Priority[] }) {
  const notes = useNote(day).data?.body ?? '';
  const [withNotes, setWithNotes] = useState(false);
  return (
    <details className={styles.claude}>
      <summary>Talk it through with Claude</summary>
      {notes.trim() && (
        <label className={formStyles.option}>
          <input type="checkbox" checked={withNotes} onChange={(event) => setWithNotes(event.target.checked)} />
          <span>Include my notes of the day</span>
        </label>
      )}
      <CopyForClaude message={eveningMessage(priorities, withNotes ? notes : '')} />
    </details>
  );
}
