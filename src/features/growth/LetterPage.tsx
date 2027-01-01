import { Link, useParams } from 'react-router';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import { formatWeek } from '../../lib/dates';
import { flowers } from '../../lib/flora';
import { useProfile } from '../settings/useProfile';
import { Bouquet, bouquetOf } from './Bouquet';
import styles from './Growth.module.css';
import { byCategory, writeLetter } from './letter';
import { SavePicture } from './SavePicture';
import { totals, useLetters } from './useLetters';

const isDay = (text: string) => /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text));

export function LetterPage() {
  const { week = '' } = useParams();
  return isDay(week) ? <Letter monday={week} /> : <NoLetter />;
}

function NoLetter() {
  return (
    <Page name="Sunday Letter" heading="There is no letter for this week" flower="fern">
      <RowLink to="/growth" title="Growth" detail="See the letters you have." />
    </Page>
  );
}

function Letter({ monday }: { monday: string }) {
  const letters = useLetters(monday);
  const profile = useProfile();
  if (!letters.data) {
    return (
      <Page name="Sunday Letter" heading="The Sunday Letter">
        <QueryNotice query={letters} />
      </Page>
    );
  }
  const week = letters.data.find((letter) => letter.week === monday);
  if (!week) return <NoLetter />;
  const before = letters.data.find((letter) => letter.week !== monday);
  const { done } = totals(week);
  const categories = byCategory(week);
  const name = profile.data?.display_name;

  return (
    <Page
      name="Sunday Letter"
      heading="The Sunday Letter"
      note={formatWeek(monday)}
      lead={
        done > 0 && (
          <figure className={styles.frame}>
            <Bouquet week={week} />
            <figcaption>{done === 1 ? '1 bloom' : `${done} blooms`}, grown by you</figcaption>
          </figure>
        )
      }
      flower={done > 0 ? undefined : 'olive'}
    >
      <div className={styles.letter}>
        <p className={styles.hand}>{name ? `Dear ${name},` : 'Hello,'}</p>
        {writeLetter(week, before).map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <p className={styles.hand}>See you next Sunday</p>
      </div>
      {week.can_change && <p className={styles.small}>This week can still grow until midnight.</p>}

      {week.habits.length > 0 && (
        <section className={styles.section}>
          <h2>{done > 0 ? 'In your bouquet' : 'Your habits'}</h2>
          <ul className={styles.counts}>
            {week.habits.map((habit) => (
              <li key={habit.habit_id}>
                <span>
                  {habit.name}
                  <small>{flowers[habit.plant].name}</small>
                </span>
                <span>
                  {habit.done} of {habit.planned}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {done > 0 && categories.length > 0 && (
        <section className={styles.section}>
          <h2>Where you grew</h2>
          <ul className={styles.counts}>
            {categories.map(({ name, done, planned }) => (
              <li key={name}>
                <span>{name}</span>
                <span>
                  {done} of {planned}
                </span>
                <span className={styles.bar} aria-hidden="true">
                  <span style={{ width: `${(100 * done) / planned}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={styles.section}>
        <h2>Your minutes</h2>
        <ul className={styles.counts}>
          <li>
            <span>Earned</span>
            <span>{week.minutes_earned} min</span>
          </li>
          <li>
            <span>Set aside for apps</span>
            <span>{week.minutes_spent} min</span>
          </li>
        </ul>
      </section>
      <div className={styles.save}>
        {done > 0 && (
          <>
            <SavePicture
              title={formatWeek(monday)}
              blooms={done}
              drawing={bouquetOf(week)}
              fileName={`bouquet-${monday}`}
            />
            <p className={styles.small}>The picture shows your flowers and the dates, not the names of your habits.</p>
          </>
        )}
        <Link to="/growth">All letters</Link>
      </div>
    </Page>
  );
}
