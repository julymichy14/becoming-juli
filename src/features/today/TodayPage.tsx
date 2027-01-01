import { useState } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import { daysBetween, formatDay, formatWeek, fromDay } from '../../lib/dates';
import { describeBreak, useBreaks } from '../breaks/useBreaks';
import { useChurch } from '../church/useChurch';
import { ColorTask } from '../color/ColorTask';
import { useColorToday } from '../color/useColor';
import { Agenda } from '../day/Agenda';
import { useHolds, usePriorities, type Hold } from '../day/useDay';
import { appNames } from '../../lib/apps';
import { TimeLeft } from '../focus/TimeLeft';
import { useTodaysHabits } from '../habits/useHabits';
import { MercyNote } from '../gate/MercyNote';
import { useProfile } from '../settings/useProfile';
import { useLetters } from '../growth/useLetters';
import { Garden } from './Garden';
import { greet, verseFor } from './greeting';
import { TodayHabit } from './TodayHabit';
import styles from './TodayPage.module.css';

/** What a habit's row wants to remember. Kept here because at midnight the row itself may disappear. */
export type RowNote = { name: string; draft?: string; problem?: string };

export function TodayPage() {
  const today = useTodaysHabits();
  const breaks = useBreaks();
  const profile = useProfile();
  const color = useColorToday().data;
  const church = useChurch().data;
  const letter = useLetters().data?.[0];
  const holds = useHolds().data ?? [];
  const priorities = usePriorities(today.data?.day).data ?? [];
  const [notes, setNotes] = useState<Record<string, RowNote>>({});

  if (!today.data) {
    return (
      <Page name="Today" heading="Today">
        <QueryNotice query={today} />
      </Page>
    );
  }

  const { day, habits, timer } = today.data;
  const done = habits.filter((habit) => habit.completed_at).length;
  const note =
    habits.length === 0
      ? 'A clear page for today'
      : done === habits.length
        ? 'Everything is in bloom'
        : breaks.data?.now
          ? 'Nothing is asked of you today'
          : 'Your habits for today';
  const verse = verseFor(day);
  // At the top while it goes on and on Saturdays before 18:00, when church is, otherwise among the other rows
  const churchFirst = Boolean(church?.until) || (fromDay(day).getDay() === 6 && church?.late === false);
  const churchRow = (
    <RowLink
      to="/church"
      title="Church time"
      detail={church?.until ? 'Your apps wait until 18:00.' : 'Let your apps wait until 18:00.'}
    />
  );
  const leftBehind = Object.entries(notes).filter(
    ([id, note]) => (note.problem || note.draft?.trim()) && !habits.some((habit) => habit.habit_id === id),
  );

  return (
    <Page
      name="Today"
      bar={formatDay(fromDay(day))}
      heading={greet(profile.data?.display_name ?? '')}
      note={note}
      lead={
        <>
          {habits.length > 0 && (
            <p role="status" className={styles.progress}>
              {done} of {habits.length} done
            </p>
          )}
          <Garden habits={habits} timer={timer?.day === day ? timer : null} />
        </>
      }
    >
      {leftBehind.map(([id, { name, draft, problem }]) => (
        <div key={id} role="alert" className={styles.leftBehind}>
          <p>
            {name} is not on today&rsquo;s page. {problem}
          </p>
          {draft?.trim() && (
            <>
              <p>Your words were not saved. Copy them if you want to keep them:</p>
              <p className={styles.reflection}>{draft}</p>
            </>
          )}
        </div>
      ))}
      {/* On Sunday evening, and the Monday after */}
      {letter && daysBetween(letter.week, day) <= 7 && (
        <RowLink
          to={`/growth/${letter.week}`}
          title="Your Sunday Letter"
          detail={`Your bouquet of ${formatWeek(letter.week)} is ready.`}
        />
      )}
      {timer && timer.day !== day && (
        <RowLink to={`/focus/${timer.habitId}/${timer.day}`} title={timer.name} detail={<TimeLeft timer={timer} />} />
      )}
      <MercyNote />
      {churchFirst && churchRow}
      <ColorTask day={day} />
      <Agenda title="What matters today" priorities={priorities} />
      {habits.length === 0 ? (
        <>
          <EmptyState plant="olive">
            <p>Nothing is planned. Habits appear here on the days you choose, each with its own plant.</p>
            <p>Finish one and it comes into bloom.</p>
          </EmptyState>
          <RowLink to="/habits" title="Your habits" detail="Add one, or change its days." />
        </>
      ) : (
        <ul className={styles.list}>
          {habits.map((habit) => (
            <TodayHabit
              key={habit.habit_id}
              habit={habit}
              day={day}
              timer={timer?.habitId === habit.habit_id && timer.day === day ? timer : null}
              waitsFor={holds.find((hold) => hold.habits.includes(habit.habit_id))?.name}
              holding={describeHold(holds.find((hold) => hold.habit_id === habit.habit_id))}
              note={notes[habit.habit_id]}
              onNote={(change) =>
                setNotes((all) => ({
                  ...all,
                  [habit.habit_id]: { ...all[habit.habit_id], name: habit.name, ...change },
                }))
              }
            />
          ))}
        </ul>
      )}
      {profile.data?.show_verse && (
        <figure className={styles.verse}>
          <blockquote>{verse.words}</blockquote>
          <figcaption>{verse.place} (NIV)</figcaption>
        </figure>
      )}
      <RowLink to="/day" title="My day" detail="Your priorities, and a sheet for notes." />
      <RowLink
        to="/breaks"
        title={breaks.data?.now ? describeBreak(breaks.data.now) : 'Take a break'}
        detail={breaks.data?.now ? 'Change it, or plan another.' : 'Plan a rest day or a vacation.'}
      />
      {!churchFirst && churchRow}
      {color && !color.started && (
        <RowLink to="/color" title="My Year in Color" detail="One color and a few words, every evening at 21:00." />
      )}
      <RowLink to="/journal" title="Journal" detail="A few lines about your day. In German, they can earn minutes." />
    </Page>
  );
}

/** Such as "Instagram, TikTok and your minutes wait for this". Waiting habits say it themselves. */
function describeHold(hold: Hold | undefined) {
  if (!hold) return undefined;
  const apps = hold.apps.map((app) => appNames.get(app) ?? app);
  const all = apps.length === appNames.size ? ['Every app'] : apps;
  const waiting = hold.minutes ? [...all, 'your minutes'] : all;
  if (waiting.length === 0) return undefined;
  const list = new Intl.ListFormat('en-GB').format(waiting);
  return `${list[0]?.toUpperCase()}${list.slice(1)} ${waiting.length === 1 && !hold.minutes ? 'waits' : 'wait'} for this`;
}
