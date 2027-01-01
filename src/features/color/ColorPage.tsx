import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { addDays, formatDay, fromDay } from '../../lib/dates';
import { describeChangeError } from '../habits/useChange';
import styles from './Color.module.css';
import { ColorForm } from './ColorForm';
import { moodOf, moods } from './moods';
import { useColorToday, useColorYear, useStartColor, useStopColor, type ColorDay } from './useColor';
import { YearGrid } from './YearGrid';

const title = 'My Year in Color';

export function ColorPage() {
  const today = useColorToday();
  const { started = null, latest = '', due = null } = today.data ?? {};
  const [chosenYear, setYear] = useState<string>();
  // On January 1 the newest day is still in the old year, unless it only began today.
  const newest = started && started > latest ? started : latest;
  const year = chosenYear ?? newest.slice(0, 4);
  const days = useColorYear(year);
  const [editing, setEditing] = useState<string>();
  const form = useRef<HTMLDivElement>(null);

  // The button for changing a day is further down
  useEffect(() => {
    if (editing) form.current?.scrollIntoView();
  }, [editing]);

  if (!today.data || !days.data) {
    return (
      <Page name={title} heading={title}>
        <QueryNotice query={today.data ? days : today} />
      </Page>
    );
  }

  const entries = days.data;
  const done = entries.find((entry) => entry.day === latest);
  const day = editing ?? due;
  const before = entries.find((entry) => entry.day === day);

  return (
    <Page
      name={title}
      heading={title}
      note={year}
      lead={
        <>
          {/* CSS shows the one that fits the page */}
          <YearGrid year={year} days={entries} />
          <YearGrid year={year} days={entries} wide />
          <ul className={styles.legend}>
            {moods.map(({ id, name, color }) => (
              <li key={id}>
                <span className={styles.swatch} style={{ background: color }} />
                {name}
              </li>
            ))}
          </ul>
        </>
      }
    >
      {!started && <Start />}
      {started && due && (
        <p role="status" className={styles.waiting}>
          Your wallet shows 0 minutes and every connected app waits until {formatDay(fromDay(due))} has its color. Then
          everything comes back at once.
        </p>
      )}
      {started && !due && (
        <p role="status" className={styles.ready}>
          {done && `${formatDay(fromDay(latest))} has its color. `}
          The next one opens at 21:00.
        </p>
      )}
      {day && (
        <div ref={form}>
          <ColorForm
            key={day}
            day={day}
            question={`How did ${formatDay(fromDay(day))} feel?`}
            before={before}
            onSaved={() => setEditing(undefined)}
          />
        </div>
      )}
      {editing && (
        <Button variant="quiet" onClick={() => setEditing(undefined)}>
          Cancel
        </Button>
      )}

      <Days days={entries} year={year} started={started} latest={latest} due={due} onEdit={setEditing} />
      <div className={styles.years}>
        {(entries.length > 0 || (started ?? '9999') < year) && (
          <Button variant="quiet" onClick={() => setYear(String(Number(year) - 1))}>
            {Number(year) - 1}
          </Button>
        )}
        {year < newest.slice(0, 4) && (
          <Button variant="quiet" onClick={() => setYear(String(Number(year) + 1))}>
            {Number(year) + 1}
          </Button>
        )}
      </div>

      {started && <OnYourIphone />}
      {started && !due && <Stop />}
    </Page>
  );
}

function Start() {
  const start = useStartColor();
  return (
    <section className={styles.section}>
      <p>
        Every evening from 21:00, a few short questions help you find the color of the day. Then you write a few words
        and one thing you are grateful for. By December you will see your whole year at once.
      </p>
      <p>
        It comes with a rule: from 21:00 until you have done it, your wallet shows 0 minutes and every connected app
        waits, WhatsApp too, also on rest days and vacations. Afterwards all your minutes are back. Only from 23:00 to
        midnight every app opens anyway.
      </p>
      <Button onClick={() => !start.isPending && start.mutate(undefined)}>
        {start.isPending ? 'Starting' : 'Start my year'}
      </Button>
      {start.isError && <p role="alert">{describeChangeError(start.error)}</p>}
    </section>
  );
}

function Stop() {
  const stop = useStopColor();
  return (
    <details className={styles.section}>
      <summary>Stop My Year in Color</summary>
      <p>Nothing waits for it any more, and your colors stay here. You can start again on any day.</p>
      <Button variant="quiet" onClick={() => !stop.isPending && stop.mutate(undefined)}>
        Stop it
      </Button>
      {stop.isError && <p role="alert">{describeChangeError(stop.error)}</p>}
    </details>
  );
}

/** Every day since it began, by month, so the grid can also be read as words. */
function Days(props: {
  days: ColorDay[];
  year: string;
  started: string | null;
  latest: string;
  /** Already asked for above the list. */
  due: string | null;
  onEdit: (day: string) => void;
}) {
  const { days, year, started, latest, due, onEdit } = props;
  const byDay = new Map(days.map((entry) => [entry.day, entry]));
  // Days without a color since it began can still get one.
  for (let day = started ?? '9999'; day <= latest; day = addDays(day, 1)) {
    if (day.startsWith(year) && !byDay.has(day) && day !== due)
      byDay.set(day, { day, mood: '', note: '', grateful: null });
  }
  const all = [...byDay.values()].sort((a, b) => b.day.localeCompare(a.day));
  const months = [...new Set(all.map(({ day }) => day.slice(0, 7)))];
  const monthName = new Intl.DateTimeFormat('en-US', { month: 'long' });

  return months.map((month, i) => (
    <details key={month} className={styles.month} open={i === 0}>
      <summary>{monthName.format(fromDay(`${month}-01`))}</summary>
      <ul>
        {all
          .filter(({ day }) => day.startsWith(month))
          .map(({ day, mood: id, note, grateful }) => {
            const mood = moodOf(id);
            return (
              <li key={day}>
                <span className={styles.swatch} style={{ background: mood?.color }} />
                <span className={styles.words}>
                  <small>
                    {formatDay(fromDay(day))}
                    {mood && ` · ${mood.name}`}
                  </small>
                  {mood ? note : 'No color'}
                  {grateful && <small>Grateful for: {grateful}</small>}
                </span>
                <Button
                  variant="quiet"
                  aria-label={`${mood ? 'Change' : 'Add'} ${formatDay(fromDay(day))}`}
                  onClick={() => onEdit(day)}
                >
                  {mood ? 'Change' : 'Add'}
                </Button>
              </li>
            );
          })}
      </ul>
    </details>
  ));
}

function OnYourIphone() {
  return (
    <details className={styles.section}>
      <summary>Open it by itself at 21:00 on your iPhone</summary>
      <p>
        Your apps already ask when you open them. To be taken here even while you are inside one, make one more
        automation in Shortcuts: Time of Day, 21:01, Daily, and Run Immediately. Give it two actions:
      </p>
      <ol>
        <li>
          Text: <code>evening</code>
        </li>
        <li>Run Shortcut: Juli gate, with that Text as its input.</li>
      </ol>
      <p>If the day already has its color, nothing opens.</p>
    </details>
  );
}
