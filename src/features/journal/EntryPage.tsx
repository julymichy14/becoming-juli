import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router';
import { Button } from '../../components/Button';
import { TextArea } from '../../components/Field';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import { formatDay, fromDay } from '../../lib/dates';
import formStyles from '../habits/HabitForm.module.css';
import { describeChangeError } from '../habits/useChange';
import styles from './JournalPage.module.css';
import { GermanCheck } from './GermanCheck';
import { useDeleteEntry, useEntry, useSaveEntry, type Entry } from './useJournal';
import { askLock } from './useJournalKey';

const prompts = [
  'What gave you energy today?',
  'What would you like to remember about today?',
  'What felt heavy, and what helped?',
  'What are you looking forward to?',
  'What did you do for yourself today?',
];

/** /journal/new, or /journal/ and the id of an entry. */
export function EntryPage() {
  const { id = 'new' } = useParams();
  const entry = useEntry(id);
  const isNew = id === 'new';
  const heading = isNew ? 'What is on your mind?' : entry.data ? formatDay(fromDay(entry.data.day)) : 'Entry';

  return (
    <Page name={isNew ? 'New entry' : 'Entry'} heading={heading} flower="violet">
      {isNew || entry.data ? (
        <EntryForm key={id} entry={entry.data ?? undefined} />
      ) : entry.isSuccess ? (
        <RowLink to="/journal" title="Back to your journal" detail="This entry is no longer here." />
      ) : (
        <QueryNotice query={entry} />
      )}
    </Page>
  );
}

function EntryForm({ entry }: { entry?: Entry }) {
  const navigate = useNavigate();
  const save = useSaveEntry();
  const remove = useDeleteEntry();
  const [id] = useState(() => entry?.id ?? crypto.randomUUID()); // kept, so a retry cannot save it twice
  const [body, setBody] = useState(entry?.body ?? '');
  const [prompt, setPrompt] = useState(entry?.prompt ?? '');
  const [savedBody, setSavedBody] = useState(entry?.body ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const leaving = useRef(false); // set when we leave on purpose
  const isNew = useRef(!entry); // until a save is confirmed
  const known = useRef(entry ? [entry.version] : []); // the version we opened, and every one we sent
  const queue = useRef(Promise.resolve(true));
  const changed = body.trim() !== savedBody;
  const blocker = useBlocker(() => changed && !leaving.current);

  async function send(words: string) {
    setError('');
    const version = crypto.randomUUID();
    const before = [...known.current];
    known.current.push(version); // now, because the reply may get lost after it was saved
    try {
      await save.mutateAsync({
        p_id: id,
        p_body: words,
        p_prompt: prompt,
        p_version: version,
        p_known: before,
        p_is_new: isNew.current,
      });
      isNew.current = false;
      setSavedBody(words.trim());
      return true;
    } catch (e) {
      setError(describeChangeError(e));
      return false;
    }
  }

  /** Saves the words as they are now, after any save that is still going. Returns whether it worked. */
  function store() {
    queue.current = queue.current.then(() => send(body));
    return queue.current;
  }

  useEffect(() => {
    if (!changed) return;
    // An iPhone may close the app while you look at something else, so save when you leave it.
    const onHide = () => {
      if (document.visibilityState === 'hidden' && body.trim()) void store();
    };
    // On a Mac, the browser itself asks before a tab with unsaved words closes or reloads.
    const onClose = (event: BeforeUnloadEvent) => event.preventDefault();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', onClose);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('beforeunload', onClose);
    };
  });

  // While you look at an entry, its journal stays open. Asking is enough to keep it so.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') askLock().catch(() => {});
    }, 4 * 60_000);
    return () => clearInterval(timer);
  }, []);

  async function leave() {
    leaving.current = true;
    await navigate('/journal');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!body.trim()) return setError('Write a few words first.');
    setSubmitting(true);
    if (!changed || (await store())) await leave();
    else setSubmitting(false);
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      {prompt && <p className={styles.prompt}>{prompt}</p>}
      <TextArea
        label="Your words"
        maxLength={20000}
        readOnly={submitting}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      {!entry && !savedBody && (
        <div>
          <Button
            variant="quiet"
            onClick={() => setPrompt(prompts[(prompts.indexOf(prompt) + 1) % prompts.length] ?? '')}
          >
            {prompt ? 'Another question' : 'Give me a question'}
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
      {blocker.state === 'blocked' && (
        <div role="alert" className={styles.leaving}>
          <p>Your latest words are not saved yet.</p>
          <div className={styles.choice}>
            {/* You just asked to leave, so bring the question into view, on the safe choice. */}
            {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
            <Button variant="quiet" autoFocus onClick={() => blocker.reset()}>
              Keep writing
            </Button>
            <Button variant="quiet" onClick={() => blocker.proceed()}>
              Leave without saving
            </Button>
          </div>
        </div>
      )}
      <Button type="submit">{submitting ? 'Saving' : 'Save'}</Button>

      <GermanCheck
        id={id}
        day={entry?.day}
        onSave={async () => {
          if (body.trim()) return !changed || (await store());
          setError('Write a few words first.');
          return false;
        }}
      />

      {entry &&
        (confirming ? (
          <div>
            <p>Delete this entry? This cannot be undone.</p>
            <div className={styles.choice}>
              {/* eslint-disable-next-line jsx-a11y/no-autofocus -- the pressed button just disappeared */}
              <Button variant="quiet" autoFocus onClick={() => setConfirming(false)}>
                Keep it
              </Button>
              <Button
                variant="quiet"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutateAsync(entry.id).then(leave, (e: unknown) => setError(describeChangeError(e)))
                }
              >
                Delete forever
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <Button variant="quiet" onClick={() => setConfirming(true)}>
              Delete this entry
            </Button>
          </div>
        ))}
    </form>
  );
}
