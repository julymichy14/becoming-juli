import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import { addDays, formatDay, formatWeek, fromDay } from '../../lib/dates';
import { useBreaks } from '../breaks/useBreaks';
import { moodOf } from '../color/moods';
import { useColorYear } from '../color/useColor';
import { addMonths, bloomCount, byHabit, formatMonth, inWords, mondayOf, stemsFor } from './blooms';
import { bouquetFrom, Drawing } from './Bouquet';
import { Calendar } from './Calendar';
import { Grateful } from './Grateful';
import styles from './Growth.module.css';
import { SavePicture } from './SavePicture';
import { useBloomYear, useMonthNotes, useMonthTotals } from './useHerbarium';

export function MonthPage() {
  const { month = '' } = useParams();
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? <Month key={month} month={month} /> : <NoMonth />;
}

function NoMonth() {
  return (
    <Page name="Month" heading="There is no such month" flower="fern">
      <RowLink to="/growth" title="Growth" detail="Back to your herbarium." />
    </Page>
  );
}

function Month({ month }: { month: string }) {
  const year = month.slice(0, 4);
  const blooms = useBloomYear(year);
  const totals = useMonthTotals(year);
  const notes = useMonthNotes(month);
  const colors = useColorYear(year);
  const today = useBreaks().data?.day;
  const [chosen, setChosen] = useState<string>();
  const title = formatMonth(month);

  const waiting = [blooms, totals, notes, colors].find((query) => !query.data);
  if (waiting || !blooms.data || !notes.data || !today) {
    return (
      <Page name={title} heading={title}>
        {waiting && <QueryNotice query={waiting} />}
      </Page>
    );
  }

  const days = blooms.data.filter(({ day }) => day.startsWith(month));
  const count = bloomCount(days);
  const grown = byHabit(days);
  const numbers = totals.data?.find((row) => row.month === Number(month.slice(5)));
  // Today, or in another month the last day that bloomed
  const day = chosen ?? (today.startsWith(month) ? today : days.at(-1)?.day);
  const drawing = bouquetFrom(stemsFor(grown), Number(month.slice(5)));
  // The weeks that are over and have a bloom, each named by its Monday
  const weeks = [...new Set(days.map((bloom) => mondayOf(bloom.day)))].filter((monday) => addDays(monday, 6) < today);

  return (
    <Page
      name={title}
      heading={title}
      note={count > 0 ? inWords(count) : 'a quiet month'}
      lead={
        <>
          <Calendar
            month={month}
            today={today}
            days={days}
            breaks={notes.data.breaks}
            chosen={day}
            onChoose={setChosen}
          />
          <nav className={styles.turn} aria-label="Months">
            <Link to={`/growth/month/${addMonths(month, -1)}`}>{formatMonth(addMonths(month, -1))}</Link>
            {month < today.slice(0, 7) && (
              <Link to={`/growth/month/${addMonths(month, 1)}`}>{formatMonth(addMonths(month, 1))}</Link>
            )}
          </nav>
        </>
      }
    >
      {day && (
        <section className={styles.day} aria-live="polite">
          <h2>{formatDay(fromDay(day))}</h2>
          <Day
            habits={days.find((bloom) => bloom.day === day)?.habits ?? []}
            words={notes.data.words.filter((word) => word.day === day)}
            color={colors.data?.find((color) => color.day === day)}
          />
        </section>
      )}
      {count > 0 && (
        <figure className={styles.scrap}>
          <Drawing drawing={drawing} />
          <figcaption>
            {title}, {inWords(count)}
          </figcaption>
        </figure>
      )}
      <section className={styles.section}>
        <h2>The month in numbers</h2>
        <ul className={styles.counts}>
          <li>
            <span>Days with a bloom</span>
            <span>{days.length}</span>
          </li>
          {grown.map(({ habit_id, name, count: times }) => (
            <li key={habit_id}>
              <span>
                <Link to={`/growth/habit/${habit_id}`}>{name}</Link>
              </span>
              <span>{times}</span>
            </li>
          ))}
          <li>
            <span>Minutes earned</span>
            <span>{numbers?.earned ?? 0} min</span>
          </li>
          <li>
            <span>Minutes used</span>
            <span>{numbers?.used ?? 0} min</span>
          </li>
          <li>
            <span>
              <Link to="/journal">Journal pages</Link>
            </span>
            <span>{numbers?.pages ?? 0}</span>
          </li>
        </ul>
      </section>
      <Grateful days={(colors.data ?? []).filter((color) => color.day.startsWith(month))} />
      {weeks.length > 0 && (
        <section className={styles.section}>
          <h2>Sunday Letters</h2>
          <ul className={styles.links}>
            {weeks.map((monday) => (
              <li key={monday}>
                <Link to={`/growth/${monday}`}>{formatWeek(monday)}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className={styles.save}>
        {count > 0 && (
          <>
            <SavePicture title={title} blooms={count} drawing={drawing} fileName={`bouquet-${month}`} />
            <p className={styles.small}>The picture shows your flowers and the month, not the names of your habits.</p>
          </>
        )}
        <Link to="/growth">Back to Growth</Link>
      </div>
    </Page>
  );
}

type DayProps = {
  habits: { habit_id: string; name: string }[];
  words: { habit_id: string; name: string; reflection: string | null }[];
  color?: { mood: string; note: string };
};

function Day({ habits, words, color }: DayProps) {
  const mood = color && moodOf(color.mood);
  return (
    <>
      <p>
        {habits.length > 0
          ? `${new Intl.ListFormat('en-US').format(habits.map(({ name }) => name))} bloomed.`
          : 'Nothing bloomed on this day, and that is fine.'}
      </p>
      {mood && (
        <p className={styles.mood}>
          <span style={{ background: mood.color }} />
          {mood.name}: {color.note}
        </p>
      )}
      {words.map(({ habit_id, name, reflection }) => (
        <blockquote key={habit_id}>
          {reflection}
          <small>{name}</small>
        </blockquote>
      ))}
    </>
  );
}
