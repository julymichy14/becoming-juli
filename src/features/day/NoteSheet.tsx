import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router';
import { Button } from '../../components/Button';
import { TextArea } from '../../components/Field';
import { describeChangeError } from '../habits/useChange';
import styles from './Day.module.css';
import { useSaveNote, type Note } from './useDay';

const pauseMs = 1200; // saves when you stop writing for a moment

/** A free sheet that saves itself. */
export function NoteSheet({ day, note }: { day: string; note: Note | null }) {
  const saveNote = useSaveNote(day);
  const [body, setBody] = useState(note?.body ?? '');
  const [state, setState] = useState<'saved' | 'writing' | 'failed'>('saved');
  const [error, setError] = useState('');
  const latest = useRef(body); // what is on the sheet now
  const sent = useRef(body); // what was sent last
  const known = useRef(note ? [note.version] : []); // the version we opened, and every one we sent
  const timer = useRef(0);
  const blocker = useBlocker(state === 'failed');

  async function save() {
    window.clearTimeout(timer.current);
    if (latest.current === sent.current) return;
    const words = latest.current;
    const before = sent.current;
    const version = crypto.randomUUID();
    const versions = [...known.current];
    known.current.push(version); // now, because the reply may get lost after it was saved
    sent.current = words;
    try {
      await saveNote(words, version, versions);
      setError('');
      if (latest.current === words) setState('saved');
    } catch (e) {
      sent.current = before;
      setError(describeChangeError(e));
      setState('failed');
    }
  }

  function write(words: string) {
    latest.current = words;
    setBody(words);
    setState('writing');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void save(), pauseMs);
  }

  const saveNow = useRef(save);
  useEffect(() => {
    saveNow.current = save;
  });
  useEffect(() => {
    // An iPhone may close the app while you look at something else, so save when you leave it.
    const onHide = () => {
      if (document.visibilityState === 'hidden') void saveNow.current();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      void saveNow.current(); // and when you open another page
    };
  }, []);
  useEffect(() => {
    if (state === 'saved') return;
    const onClose = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onClose);
    return () => window.removeEventListener('beforeunload', onClose);
  }, [state]);

  return (
    <section className={styles.sheet}>
      <h2>Notes of the day</h2>
      <TextArea
        label="What you did, could do or have to do"
        maxLength={20000}
        value={body}
        onChange={(event) => write(event.target.value)}
      />
      {state === 'failed' ? (
        <div role="alert">
          <p>{error}</p>
          <Button variant="quiet" onClick={() => void save()}>
            Save again
          </Button>
          {blocker.state === 'blocked' && (
            <Button variant="quiet" onClick={() => blocker.proceed()}>
              Leave without saving
            </Button>
          )}
        </div>
      ) : (
        <p role="status" className={styles.saved}>
          {state === 'writing' ? 'Writing' : body ? 'Saved' : 'It saves itself while you write.'}
        </p>
      )}
    </section>
  );
}
