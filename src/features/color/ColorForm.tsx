import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import formStyles from '../habits/HabitForm.module.css';
import { describeChangeError } from '../habits/useChange';
import styles from './Color.module.css';
import { ColorTest, TestResult } from './ColorTest';
import { readTest } from './sentences';
import { moods } from './moods';
import { useSaveColor, type ColorDay } from './useColor';

type Props = {
  day: string;
  question: string;
  /** What the day has now, when you change it. */
  before?: ColorDay;
  onSaved: () => void;
};

/** First the test, then a color, a few words and a gratitude. A day that has its color skips the test. */
export function ColorForm({ day, question, before, onSaved }: Props) {
  const save = useSaveColor();
  const [given, setGiven] = useState<(number | undefined)[]>([]);
  const [picked, setPicked] = useState(before?.mood);
  const [note, setNote] = useState(before?.note ?? '');
  const [grateful, setGrateful] = useState(before?.grateful ?? '');
  const [error, setError] = useState('');
  const result = readTest(given);
  // What you pick yourself always wins over the test.
  const mood = picked ?? (result?.strongest.length === 1 ? result.strongest[0] : undefined);

  function answer(sentence: number, points: number) {
    setGiven((all) => {
      const next = [...all];
      next[sentence] = points;
      return next;
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending) return;
    if (!mood) return setError('Choose a color first.');
    if (!note.trim()) return setError('Write a few words first.');
    if (!grateful.trim()) return setError('Write one thing you are grateful for.');
    setError('');
    try {
      await save.mutateAsync({ day, mood, note, grateful });
      onSaved();
    } catch (e) {
      setError(describeChangeError(e));
    }
  }

  return (
    <form className={formStyles.form} onSubmit={submit}>
      {!before && (
        <section>
          <h2>{question}</h2>
          <ColorTest given={given} onAnswer={answer} />
        </section>
      )}
      {result && <TestResult result={result} />}
      {(before ?? result) && (
        <>
          <fieldset className={formStyles.group}>
            <legend>{before ? question : 'The color of the day'}</legend>
            <div className={styles.moods}>
              {moods.map(({ id, name, color }) => (
                <label key={id} className={styles.mood}>
                  <input type="radio" name="mood" value={id} checked={mood === id} onChange={() => setPicked(id)} />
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
          <Field
            label="One thing I am grateful for"
            hint="Small things count too."
            maxLength={200}
            autoComplete="off"
            value={grateful}
            onChange={(event) => setGrateful(event.target.value)}
          />
          {error && (
            <p role="alert" className={formStyles.error}>
              {error}
            </p>
          )}
          <Button type="submit">{save.isPending ? 'Saving' : 'Save the color'}</Button>
        </>
      )}
    </form>
  );
}
