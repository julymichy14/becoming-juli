import { useState } from 'react';
import { Field, Select } from '../../components/Field';
import type { HabitStart } from './HabitForm';
import styles from './HabitForm.module.css';
import { months, weekdays, weeksOfMonth } from './schedule';

type Often = 'weekly' | 'monthly' | 'yearly' | 'every';

const oftenOf = (repeats = 'weekly'): Often =>
  repeats.startsWith('month')
    ? 'monthly'
    : repeats.startsWith('every')
      ? 'every'
      : repeats === 'yearly'
        ? 'yearly'
        : 'weekly';

/** How often it comes back. Part of the habit form: readPlan in schedule.ts reads these fields by their names. */
export function ScheduleFields({ first }: { first?: HabitStart }) {
  const [often, setOften] = useState(oftenOf(first?.repeats));
  const [byDate, setByDate] = useState(first?.repeats === 'month_day');
  const hasRange = Boolean(often === 'every' ? first?.ends_on : (first?.starts_on ?? first?.ends_on));
  const [range, setRange] = useState(hasRange);
  const now = new Date();
  const today = now.toLocaleDateString('sv-SE'); // Swedish writes dates the way the database does: 2026-12-31

  return (
    <fieldset className={`${styles.group} ${styles.schedule}`}>
      <legend>How often</legend>
      <Select
        label="It comes back"
        name="often"
        value={often}
        onChange={(event) => setOften(event.target.value as Often)}
      >
        <option value="weekly">Every week</option>
        <option value="monthly">Every month</option>
        <option value="yearly">Once a year</option>
        <option value="every">Every few days, weeks or months</option>
      </Select>

      {often === 'weekly' && (
        <div className={styles.days} role="group" aria-label="Days">
          {weekdays.map(({ value, short, long }) => (
            <label key={value} className={styles.day}>
              <input
                type="checkbox"
                name="weekday"
                value={value}
                aria-label={long}
                defaultChecked={(first?.repeats ?? 'weekly') !== 'weekly' || (first?.weekdays?.includes(value) ?? true)}
              />
              {short}
            </label>
          ))}
        </div>
      )}

      {often === 'monthly' && (
        <>
          <div role="group" aria-label="Which day of the month">
            <label className={styles.option}>
              <input type="radio" name="month-by" value="weekday" checked={!byDate} onChange={() => setByDate(false)} />
              <span>On a weekday, like the first Monday</span>
            </label>
            <label className={styles.option}>
              <input type="radio" name="month-by" value="date" checked={byDate} onChange={() => setByDate(true)} />
              <span>On a date, like the 15th</span>
            </label>
          </div>
          {byDate ? (
            <DayNumber first={first?.repeat_day ?? now.getDate()} />
          ) : (
            <div className={styles.pair}>
              <Select label="Which one" name="month-week" defaultValue={first?.repeat_week ?? 1}>
                {weeksOfMonth.map((name, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
              </Select>
              <Select
                label="Weekday"
                name="month-weekday"
                defaultValue={first?.repeats === 'month_weekday' ? first.weekdays?.[0] : 1}
              >
                {weekdays.map(({ value, long }) => (
                  <option key={value} value={value}>
                    {long}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </>
      )}

      {often === 'yearly' && (
        <div className={styles.pair}>
          <Select label="Month" name="year-month" defaultValue={first?.repeat_month ?? now.getMonth() + 1}>
            {months.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </Select>
          <DayNumber first={first?.repeat_day ?? now.getDate()} />
        </div>
      )}

      {often === 'every' && (
        <>
          <div className={styles.pair}>
            <Field
              label="Every"
              name="every"
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              required
              defaultValue={first?.repeat_every ?? 2}
            />
            <Select
              label="Of these"
              name="every-unit"
              defaultValue={first?.repeats?.startsWith('every') ? first.repeats : 'every_weeks'}
            >
              <option value="every_days">days</option>
              <option value="every_weeks">weeks</option>
              <option value="every_months">months</option>
            </Select>
          </div>
          <Field
            label="Counting from"
            hint="This is its first day, and the next ones are counted from here."
            name="starts-on"
            type="date"
            required
            defaultValue={first?.starts_on ?? today}
          />
        </>
      )}

      <label className={styles.option}>
        <input type="checkbox" name="range" checked={range} onChange={(event) => setRange(event.target.checked)} />
        <span>
          Only for a while
          <small>
            {often === 'every'
              ? 'It stops after a day you choose.'
              : 'Between two dates, like a challenge or a course.'}
          </small>
        </span>
      </label>
      {range && (
        <div className={styles.pair}>
          {often !== 'every' && (
            <Field label="First day" name="starts-on" type="date" required defaultValue={first?.starts_on ?? today} />
          )}
          <Field label="Last day" name="ends-on" type="date" required defaultValue={first?.ends_on ?? ''} />
        </div>
      )}
    </fieldset>
  );
}

const DayNumber = ({ first }: { first: number }) => (
  <Field
    label="Date"
    hint="In a shorter month, its last day."
    name="month-day"
    type="number"
    inputMode="numeric"
    min={1}
    max={31}
    required
    defaultValue={first}
  />
);
