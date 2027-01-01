import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import buttonStyles from '../../components/Button.module.css';
import { Field, TextArea } from '../../components/Field';
import { Plant } from '../../components/Plant';
import { flowers, plantKinds, stages, type PlantKind } from '../../lib/flora';
import styles from './HabitForm.module.css';
import { HoldFields } from './HoldFields';
import { weekdays } from './schedule';
import { plantKind, useSaveHabit, type Habit } from './useHabits';
import { describeChangeError } from './useChange';

/** Values to begin a new habit with. Nothing is saved until you press "Add habit". */
export type HabitStart = Partial<Habit>;

/** Adds a habit, or changes the one it is given. The browser holds the values until you save. */
export function HabitForm({ habit, start }: { habit?: Habit; start?: HabitStart }) {
  const first = habit ?? start; // what the fields begin with
  const navigate = useNavigate();
  const save = useSaveHabit();
  // Chosen once per form, so tapping "Add" again after a lost reply cannot add a second habit.
  const [newId] = useState(() => crypto.randomUUID());
  const [picked, setPicked] = useState<PlantKind>();
  const plant = picked ?? plantKind(first?.plant ?? 'olive');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();

    if (!text('name')) return setError('Give your habit a name.');
    if (!form.has('weekday')) return setError('Choose at least one day.');
    const holds = form.has('holds');
    const holdApps = form.getAll('hold-app').map(String);
    const holdHabits = form.getAll('hold-habit').map(String);
    if (holds && holdApps.length + holdHabits.length === 0 && !form.has('hold-minutes')) {
      return setError('Choose what waits for it: an app, a habit or your minutes.');
    }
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
        ...(holds && {
          p_hold_from: text('hold-from') || '00:00',
          p_hold_apps: holdApps,
          p_hold_habits: holdHabits,
          p_hold_minutes: form.has('hold-minutes'),
          p_hold_on_breaks: form.has('hold-on-breaks'),
        }),
      });
      await navigate('/habits');
    } catch (e) {
      setError(describeChangeError(e));
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <Field label="Name" name="name" maxLength={80} required autoComplete="off" defaultValue={first?.name} />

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
                defaultChecked={first?.weekdays?.includes(value) ?? true}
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
        defaultValue={first?.duration_minutes ?? 15}
      />

      <fieldset className={styles.group}>
        <legend>When you finish</legend>
        <label className={styles.option}>
          <input
            type="radio"
            name="verification"
            value="check"
            defaultChecked={(first?.verification ?? 'check') === 'check'}
          />
          <span>Mark it done</span>
        </label>
        <label className={styles.option}>
          <input type="radio" name="verification" value="timer" defaultChecked={first?.verification === 'timer'} />
          <span>Run a focus timer for those minutes</span>
        </label>
        <label className={styles.option}>
          <input
            type="radio"
            name="verification"
            value="reflection"
            defaultChecked={first?.verification === 'reflection'}
          />
          <span>Write a few words about it</span>
        </label>
        <label className={styles.option}>
          <input type="radio" name="verification" value="plan" defaultChecked={first?.verification === 'plan'} />
          <span>
            Plan the day
            <small>You write your priorities in My day.</small>
          </span>
        </label>
        <label className={styles.option}>
          <input type="radio" name="verification" value="review" defaultChecked={first?.verification === 'review'} />
          <span>
            Look back on the day
            <small>You see your priorities and notes, and write how it went.</small>
          </span>
        </label>
      </fieldset>

      <fieldset className={styles.group}>
        <legend>Before social media</legend>
        <label className={styles.option}>
          <input type="checkbox" name="required" defaultChecked={first?.required ?? true} />
          <span>
            Required
            <small>Required habits come before setting minutes aside. Optional ones never do.</small>
          </span>
        </label>
      </fieldset>

      <HoldFields first={first} id={habit?.id} />

      <Field
        label="Minutes it earns"
        hint="Added to your wallet when you finish it."
        name="reward"
        type="number"
        inputMode="numeric"
        min={0}
        max={240}
        required
        defaultValue={first?.reward_minutes ?? 10}
      />
      <Field label="Category (optional)" name="category" maxLength={40} defaultValue={first?.category} />
      <TextArea label="Notes (optional)" name="description" maxLength={500} defaultValue={first?.description} />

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
