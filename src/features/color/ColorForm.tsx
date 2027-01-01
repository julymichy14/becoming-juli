import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import formStyles from '../habits/HabitForm.module.css';
import { describeChangeError } from '../habits/useChange';
import styles from './Color.module.css';
import { moods } from './moods';
import { useSaveColor, type ColorDay } from './useColor';

type Props = {
  day: string;
  question: string;
  /** What the day has now, when you change it. */
  before?: ColorDay;
  onSaved: () => void;
};

/** Both are needed: a color, and a few words. */
export function ColorForm({ day, question, before, onSaved }: Props) {
  const save = useSaveColor();
  const [mood, setMood] = useState(before?.mood ?? '');
  const [note, setNote] = useState(before?.note ?? '');
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending) return;
    if (!mood) return setError('Choose a color first.');
    if (!note.trim()) return setError('Write a few words first.');
    setError('');
    try {
      await save.mutateAsync({ day, mood, note });
      onSaved();
    } catch (e) {
      setError(describeChangeError(e));
    }
  }

  return (
    <form className={formStyles.form} onSubmit={submit}>
      <fieldset className={formStyles.group}>
        <legend>{question}</legend>
        <div className={styles.moods}>
          {moods.map(({ id, name, color }) => (
            <label key={id} className={styles.mood}>
              <input type="radio" name="mood" value={id} checked={mood === id} onChange={() => setMood(id)} />
              <span className={styles.swatch} style={{ background: color }} />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <Field
        label="A few words about the day"
        maxLength={200}
        autoComplete="off"
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
      <Button type="submit">{save.isPending ? 'Saving' : 'Save the color'}</Button>
    </form>
  );
}
