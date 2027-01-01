import { useState, type FormEvent } from 'react';
import { Outlet } from 'react-router';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import formStyles from '../habits/HabitForm.module.css';
import styles from './JournalKey.module.css';
import { Padlock } from './Padlock';
import { useForgottenKey, useLock, useOpenJournal } from './useJournalKey';

/** Around every page of the journal. The database keeps the lock; this only asks for the key. */
export function JournalLock() {
  const lock = useLock();
  const [forgotten, setForgotten] = useState(false);
  if (lock.data === 'none' || lock.data === 'open') return <Outlet />;
  return (
    <Page
      name="Journal"
      heading={lock.data ? 'Your journal is closed' : 'Journal'}
      note={lock.data && 'for your eyes only'}
      flower="rosemary"
    >
      {!lock.data ? (
        <QueryNotice query={lock} />
      ) : forgotten ? (
        <ForgottenKey onBack={() => setForgotten(false)} />
      ) : (
        <EnterKey onForgotten={() => setForgotten(true)} />
      )}
    </Page>
  );
}

function EnterKey({ onForgotten }: { onForgotten: () => void }) {
  const open = useOpenJournal();
  const [key, setKey] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (open.isPending) return;
    setError('');
    try {
      const answer = await open.mutateAsync(key);
      if (answer === 'open') return;
      setKey('');
      setError(
        answer === 'wait'
          ? 'That was five wrong tries. Wait five minutes, then try again.'
          : 'That is not the key. Try again.',
      );
    } catch {
      setError('The journal could not be opened. Check your connection and try again.');
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <Padlock />
      <KeyField label="Your key" value={key} onChange={setKey} />
      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
      <Button type="submit">{open.isPending ? 'Opening' : 'Open my journal'}</Button>
      <div>
        <Button variant="quiet" onClick={onForgotten}>
          I forgot my key
        </Button>
      </div>
    </form>
  );
}

function ForgottenKey({ onBack }: { onBack: () => void }) {
  const forgotten = useForgottenKey();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (forgotten.isPending) return;
    setError('');
    try {
      await forgotten.mutateAsync(password);
    } catch (e) {
      setError(
        e instanceof Error && e.message === 'invalid_credentials'
          ? 'That is not the password of your account.'
          : 'That did not work. Check your connection and try again.',
      );
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <p>Your password takes the old key off. Your entries stay, and you can choose a new key afterwards.</p>
      <Field
        label="The password of your account"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
      <Button type="submit">{forgotten.isPending ? 'Checking' : 'Take the old key off'}</Button>
      <div>
        <Button variant="quiet" onClick={onBack}>
          Back to the key
        </Button>
      </div>
    </form>
  );
}

type KeyFieldProps = { label: string; hint?: string; value: string; onChange: (key: string) => void };

/** Numbers only, so an iPhone shows its number pad. */
export function KeyField({ onChange, ...field }: KeyFieldProps) {
  return (
    <Field
      {...field}
      type="password"
      inputMode="numeric"
      autoComplete="off"
      pattern="[0-9]{4,8}"
      title="4 to 8 numbers"
      maxLength={8}
      required
      onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
    />
  );
}
