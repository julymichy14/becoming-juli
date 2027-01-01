import { useState } from 'react';
import { Field } from '../../components/Field';
import { appNames } from '../../lib/apps';
import type { HabitStart } from './HabitForm';
import styles from './HabitForm.module.css';
import { useHabits } from './useHabits';

/** What waits until this habit is done. Part of the habit form, which reads the fields by their names. */
export function HoldFields({ first, id }: { first?: HabitStart; id?: string }) {
  const habits = useHabits().data ?? [];
  const [holds, setHolds] = useState(Boolean(first?.hold_from));
  const others = habits.filter(
    (habit) => habit.id !== id && (habit.status === 'active' || first?.hold_habits?.includes(habit.id)),
  );

  return (
    <fieldset className={styles.group}>
      <legend>What waits for it</legend>
      <label className={styles.option}>
        <input type="checkbox" name="holds" checked={holds} onChange={(event) => setHolds(event.target.checked)} />
        <span>
          Hold things back until it is done
          <small>Only on the days you planned it.</small>
        </span>
      </label>
      {holds && (
        <div className={styles.holds}>
          <Field
            label="From this time of day"
            hint="Midnight means from the beginning of the day."
            name="hold-from"
            type="time"
            required
            defaultValue={first?.hold_from?.slice(0, 5) ?? '00:00'}
          />
          <fieldset className={styles.group}>
            <legend>Apps that wait</legend>
            {[...appNames].map(([app, name]) => (
              <label key={app} className={styles.option}>
                <input type="checkbox" name="hold-app" value={app} defaultChecked={first?.hold_apps?.includes(app)} />
                <span>{name}</span>
              </label>
            ))}
          </fieldset>
          {others.length > 0 && (
            <fieldset className={styles.group}>
              <legend>Habits that wait</legend>
              {others.map((habit) => (
                <label key={habit.id} className={styles.option}>
                  <input
                    type="checkbox"
                    name="hold-habit"
                    value={habit.id}
                    defaultChecked={first?.hold_habits?.includes(habit.id)}
                  />
                  <span>{habit.name}</span>
                </label>
              ))}
              <p className={styles.hint}>The ones you leave out can be done at any time.</p>
            </fieldset>
          )}
          <fieldset className={styles.group}>
            <legend>And also</legend>
            <label className={styles.option}>
              <input type="checkbox" name="hold-minutes" defaultChecked={first?.hold_minutes} />
              <span>
                My minutes wait too
                <small>The wallet shows 0. They all come back when it is done.</small>
              </span>
            </label>
            <label className={styles.option}>
              <input type="checkbox" name="hold-on-breaks" defaultChecked={first?.hold_on_breaks} />
              <span>Also on rest days and vacations</span>
            </label>
          </fieldset>
        </div>
      )}
    </fieldset>
  );
}
