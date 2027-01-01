import { useState } from 'react';
import { describeChangeError } from '../habits/useChange';
import styles from './Day.module.css';
import { useCheckPriority, useRemovePriority, type Priority } from './useDay';

type Props = { title: string; priorities: Priority[]; canRemove?: boolean };

/** The priorities of today, to cross out one by one. */
export function Agenda({ title, priorities, canRemove = false }: Props) {
  const check = useCheckPriority();
  const remove = useRemovePriority();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<Record<string, boolean>>({}); // shown at once, while the database saves it
  if (priorities.length === 0) return null;

  const run = async (change: Promise<void>) => {
    setError('');
    try {
      await change;
    } catch (e) {
      setError(describeChangeError(e));
    }
  };
  const isDone = ({ id, done_at }: Priority) => saving[id] ?? done_at !== null;

  async function tick(id: string, done: boolean) {
    setSaving((all) => ({ ...all, [id]: done }));
    await run(check.mutateAsync({ id, done }));
    setSaving((all) => Object.fromEntries(Object.entries(all).filter(([other]) => other !== id)));
  }

  return (
    <section className={styles.agenda}>
      <h2>{title}</h2>
      <ul>
        {priorities.map((priority) => (
          <li key={priority.id}>
            <label>
              <input
                type="checkbox"
                checked={isDone(priority)}
                onChange={(event) => void tick(priority.id, event.target.checked)}
              />
              {isDone(priority) ? <s>{priority.words}</s> : <span>{priority.words}</span>}
            </label>
            {canRemove && (
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove: ${priority.words}`}
                onClick={() => void run(remove.mutateAsync(priority.id))}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m5 5 10 10M15 5 5 15" />
                </svg>
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
