import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import buttonStyles from '../../components/Button.module.css';
import { Field, TextArea } from '../../components/Field';
import { Plant } from '../../components/Plant';
import { flowers, plantKinds, stages, type PlantKind } from '../../lib/flora';
import styles from './HabitForm.module.css';
import { weekdays } from './schedule';
import { plantKind, useSaveHabit, type Habit } from './useHabits';
import { describeChangeError } from './useChange';

/** Adds a habit, or changes the one it is given. The browser holds the values until you save. */
export function HabitForm({ habit }: { habit?: Habit }) {
  const navigate = useNavigate();
  const save = useSaveHabit();
  // Chosen once per form, so tapping "Add" again after a lost reply cannot add a second habit.
  const [newId] = useState(() => crypto.randomUUID());
  const [picked, setPicked] = useState<PlantKind>();
  const plant = picked ?? plantKind(habit?.plant ?? 'olive');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();

    if (!text('name')) return setError('Give your habit a name.');
    if (!form.has('weekday')) return setError('Choose at least one day.');
    setError('');
    try {
      await save.mutateAsync({
        p_id: habit?.id ?? newId,
        p_is_new: !habit,
        p_name: text('name'),
        p_plant: plant,
        p_duration_minutes: Number(text('duration')),
        p_weekdays: form.getAll('weekday').map(Number),
        p_verification: text('verification'),
        p_required: form.has('required'),
        p_reward_minutes: Number(text('reward')),
        p_category: text('category'),
        p_description: text('description'),
      });
      await navigate('/habits');
    } catch (e) {
      setError(describeChangeError(e));
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <Field label="Name" name="name" maxLength={80} required autoComplete="off" defaultValue={habit?.name} />

      <fieldset className={styles.group}>
        <legend>Its flower</legend>
        <div className={styles.preview}>
          {stages.map((stage) => (
            <div key={stage}>
              <Plant kind={plant} stage={stage} />
              {stage}
            </div>
          ))}
        </div>
        <p className={styles.meaning}>
          <strong>{flowers[plant].name}</strong> often stands for {flowers[plant].meaning}. Any flower can belong to any
          habit.
        </p>
        <div className={styles.plants}>
          {plantKinds.map((kind) => (
            <label key={kind} className={styles.plant}>
              <input type="radio" name="plant" checked={plant === kind} onChange={() => setPicked(kind)} />
              <Plant kind={kind} stage="bloom" />
              {flowers[kind].name}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend>Days</legend>
        <div className={styles.days}>
          {weekdays.map(({ value, short, long }) => (
            <label key={value} className={styles.day}>
              <input
                type="checkbox"
                name="weekday"
                value={value}
                aria-label={long}
                defaultChecked={habit?.weekdays.includes(value) ?? true}
              />
              {short}
            </label>
          ))}
        </div>
      </fieldset>

      <Field
        label="How many minutes it takes"
        name="duration"
        type="number"
        inputMode="numeric"
        min={1}
        max={480}
        required
        defaultValue={habit?.duration_minutes ?? 15}
      />

      <fieldset className={styles.group}>
        <legend>When you finish</legend>
        <label className={styles.option}>
          <input
            type="radio"
            name="verification"
            value="check"
            defaultChecked={(habit?.verification ?? 'check') === 'check'}
          />
          <span>Mark it done</span>
        </label>
        <label className={styles.option}>
          <input type="radio" name="verification" value="timer" defaultChecked={habit?.verification === 'timer'} />
          <span>Run a focus timer for those minutes</span>
        </label>
        <label className={styles.option}>
          <input
            type="radio"
            name="verification"
            value="reflection"
            defaultChecked={habit?.verification === 'reflection'}
          />
          <span>Write a few words about it</span>
        </label>
      </fieldset>

      <fieldset className={styles.group}>
        <legend>Before social media</legend>
        <label className={styles.option}>
          <input type="checkbox" name="required" defaultChecked={habit?.required ?? true} />
          <span>
            Required
            <small>Required habits come before setting minutes aside. Optional ones never do.</small>
          </span>
        </label>
      </fieldset>

      <Field
        label="Minutes it earns"
        hint="Added to your wallet when you finish it."
        name="reward"
        type="number"
        inputMode="numeric"
        min={0}
        max={240}
        required
        defaultValue={habit?.reward_minutes ?? 10}
      />
      <Field label="Category (optional)" name="category" maxLength={40} defaultValue={habit?.category} />
      <TextArea label="Notes (optional)" name="description" maxLength={500} defaultValue={habit?.description} />

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        {habit && <p>Changes apply from today. Past days stay as they were.</p>}
        <Button type="submit">{save.isPending ? 'Saving' : habit ? 'Save changes' : 'Add habit'}</Button>
        <Link to="/habits" className={buttonStyles.quiet}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
