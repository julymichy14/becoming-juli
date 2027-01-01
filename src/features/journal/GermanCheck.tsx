import { useState } from 'react';
import { Button } from '../../components/Button';
import formStyles from '../habits/HabitForm.module.css';
import styles from './JournalPage.module.css';
import { useCheckGerman, useGermanToday, type Checked } from './useGerman';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const problems: Record<string, string> = {
  closed: 'Your journal has closed. Your words are saved: go back, open it with your key, then check again.',
  gone: 'This entry is no longer there, so it could not be checked.',
  not_german: 'This does not look like German, so it earns nothing.',
  busy: 'The checker is busy. Your words are saved. Try again in a minute.',
};

type Props = {
  id: string;
  /** The day the entry was written. Empty for a new one. */
  day?: string;
  /** Saves the words first. Says whether it worked. */
  onSave: () => Promise<boolean>;
};

/** An entry in German can earn minutes. Nothing is sent to the checker until you press the button. */
export function GermanCheck({ id, day, onSave }: Props) {
  const today = useGermanToday(id).data;
  const check = useCheckGerman();
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<Checked>();
  const [error, setError] = useState('');

  async function start() {
    if (checking) return;
    setChecking(true);
    setError('');
    try {
      if (await onSave()) {
        const answer = await check.mutateAsync(id);
        if ('problem' in answer) setError(problems[answer.problem] ?? problems.busy ?? '');
        else setResult(answer);
      }
    } catch {
      setError('The check did not work. Check your connection and try again.');
    }
    setChecking(false);
  }

  return (
    <section className={styles.german}>
      <h2>Practice your German</h2>
      {today && <p>{explain(today, day)}</p>}
      <p>
        The check sends this entry to LanguageTool, a free checker outside this app. It misses some mistakes. Write a
        name once in quotation marks, like “Milena”, and it never counts as one.
      </p>
      <div>
        <Button variant="quiet" onClick={() => void start()}>
          {checking ? 'Checking' : 'Check my German'}
        </Button>
      </div>
      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
      <div role="status">
        {result && (
          <p className={styles.result}>
            {count(result.correct, 'correct sentence', 'correct sentences')},{' '}
            {count(result.mistakes.length, 'mistake', 'mistakes')}.
            {result.minutes !== null && ` You earned ${count(result.minutes, 'minute', 'minutes')}.`}
          </p>
        )}
      </div>
      {result && result.mistakes.length > 0 && (
        <ul className={styles.mistakes} lang="de">
          {result.mistakes.map(({ wrong, better, why }) => (
            <li key={`${wrong} ${why}`}>
              <del>{wrong}</del> {better && <ins>{better}</ins>}
              <small>{why}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function explain(today: NonNullable<ReturnType<typeof useGermanToday>['data']>, day = today.today) {
  if (today.earned !== null)
    return `This entry earned ${count(today.earned, 'minute', 'minutes')}. You can check again to learn, but the first check decided that.`;
  if (day !== today.today) return 'Only an entry of today earns minutes. You can still check this one to learn.';
  if (today.entries_left === 0 || today.minutes_left === 0)
    return 'You have earned all German minutes of today. You can still check to learn.';
  return `Every correct sentence earns 1 minute, and every mistake takes 1 away. Today you can still earn ${count(today.minutes_left, 'minute', 'minutes')}, with ${count(today.entries_left, 'entry', 'entries')}. The first check of an entry decides.`;
}
