import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { Page } from '../../components/Page';
import formStyles from '../habits/HabitForm.module.css';
import { describeChangeError } from '../habits/useChange';
import styles from './JournalKey.module.css';
import { KeyField } from './JournalLock';
import { useLock, useRemoveKey, useSetKey } from './useJournalKey';

export function KeyPage() {
  const navigate = useNavigate();
  const hasKey = useLock().data === 'open';
  const set = useSetKey();
  const remove = useRemoveKey();
  const [key, setKey] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');

  async function change(save: () => Promise<unknown>) {
    if (set.isPending || remove.isPending) return;
    setError('');
    try {
      await save();
      await navigate('/journal');
    } catch (e) {
      setError(describeChangeError(e));
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (key !== again) return setError('The two keys are not the same.');
    void change(() => set.mutateAsync(key));
  }

  return (
    <Page name="Journal key" heading={hasKey ? 'Change your key' : 'A key for your journal'} flower="rosemary">
      <form className={styles.form} onSubmit={submit}>
        <KeyField
          label="Your new key"
          hint="4 to 8 numbers. Not the code of your iPhone."
          value={key}
          onChange={setKey}
        />
        <KeyField label="The same key again" value={again} onChange={setAgain} />
        {error && (
          <p role="alert" className={formStyles.error}>
            {error}
          </p>
        )}
        <Button type="submit">{set.isPending ? 'Saving' : 'Use this key'}</Button>
        {hasKey && (
          <div>
            <Button variant="quiet" onClick={() => void change(() => remove.mutateAsync())}>
              Take the key off
            </Button>
          </div>
        )}
      </form>
      <p className={styles.text}>
        The journal closes when you lock it, or ten minutes after you last used it. If you forget the key, the password
        of your account takes it off.
      </p>
    </Page>
  );
}
