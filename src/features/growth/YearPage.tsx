import { Link, useParams } from 'react-router';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import { useBreaks } from '../breaks/useBreaks';
import { countMoods } from '../color/moods';
import { useColorYear } from '../color/useColor';
import { bloomCount, byHabit, inWords, stemsFor } from './blooms';
import { bouquetFrom, Drawing } from './Bouquet';
import { Grateful } from './Grateful';
import styles from './Growth.module.css';
import { SavePicture } from './SavePicture';
import { useBloomYear, useMonthTotals } from './useHerbarium';

export function YearPage() {
  const { year = '' } = useParams();
  return /^20\d\d$/.test(year) ? <Year key={year} year={year} /> : <NoYear />;
}

export function NoYear() {
  return (
    <Page name="Year" heading="There is no such year" flower="fern">
      <RowLink to="/growth" title="Growth" detail="Back to your herbarium." />
    </Page>
  );
}

function Year({ year }: { year: string }) {
  const blooms = useBloomYear(year);
  const totals = useMonthTotals(year);
  const colors = useColorYear(year);
  const today = useBreaks().data?.day;
  const title = `${year} in bloom`;

  const waiting = [blooms, totals, colors].find((query) => !query.data);
  if (waiting || !blooms.data || !totals.data || !colors.data || !today) {
    return (
      <Page name={title} heading={title}>
        {waiting && <QueryNotice query={waiting} />}
      </Page>
    );
  }

  const count = bloomCount(blooms.data);
  const grown = byHabit(blooms.data);
  const stems = stemsFor(grown);
  const drawing = bouquetFrom(stems, Number(year));
  const all = stems.reduce((sum, [, n]) => sum + n, 0) === count;
  const add = (key: 'earned' | 'used' | 'pages') => totals.data.reduce((sum, row) => sum + row[key], 0);
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  // Months before the first bloom are left out, because you may not have begun yet
  const firstMonth = blooms.data[0]?.day.slice(0, 7) ?? today.slice(0, 7);
  const name = new Intl.DateTimeFormat('en-US', { month: 'long' });

  return (
    <Page
      name={title}
      heading={title}
      note={today.startsWith(year) ? 'still growing' : 'the whole year'}
      lead={
        count > 0 && (
          <figure className={styles.frame}>
            <Drawing drawing={drawing} />
            <figcaption>{inWords(count)}, grown by you</figcaption>
          </figure>
        )
      }
      flower={count > 0 ? undefined : 'olive'}
    >
      {count > 0 && !all && (
        <p className={styles.small}>A bouquet cannot hold them all, so this one shares its stems out fairly.</p>
      )}
      <h2 className={styles.title}>Month by month</h2>
      <ul className={styles.cards}>
        {months
          .filter((month) => month >= firstMonth && month <= today.slice(0, 7))
          .map((month) => {
            const number = Number(month.slice(5));
            const days = blooms.data.filter(({ day }) => day.startsWith(month));
            return (
              <li key={month}>
                <Link to={`/growth/month/${month}`}>
                  {days.length > 0 ? (
                    <Drawing drawing={bouquetFrom(stemsFor(byHabit(days)), number)} />
                  ) : (
                    <span className={styles.quiet}>A quiet month</span>
                  )}
                  <span className={styles.hand}>{name.format(new Date(Number(year), number - 1, 15))}</span>
                  {days.length > 0 && <small>{inWords(bloomCount(days))}</small>}
                </Link>
              </li>
            );
          })}
      </ul>
      <section className={styles.section}>
        <h2>The year in numbers</h2>
        <ul className={styles.counts}>
          <li>
            <span>Days with a bloom</span>
            <span>{blooms.data.length}</span>
          </li>
          {grown.map(({ habit_id, name: habit, count: times }) => (
            <li key={habit_id}>
              <span>
                <Link to={`/growth/habit/${habit_id}`}>{habit}</Link>
              </span>
              <span>{times}</span>
            </li>
          ))}
          <li>
            <span>Minutes earned</span>
            <span>{add('earned')} min</span>
          </li>
          <li>
            <span>Minutes used</span>
            <span>{add('used')} min</span>
          </li>
          <li>
            <span>Journal pages</span>
            <span>{add('pages')}</span>
          </li>
        </ul>
      </section>
      <Grateful days={colors.data} byMonth />
      <RowLink
        to={`/growth/year/${year}/statistics`}
        title={`${year} in statistics`}
        detail="Your best and hardest weeks, your streaks, and your most joyful and stressed times."
      />
      {colors.data.length > 0 && (
        <RowLink to="/color" title="My Year in Color" detail={`${countMoods(colors.data)}.`} />
      )}
      <div className={styles.save}>
        {count > 0 && (
          <>
            <SavePicture title={title} blooms={count} drawing={drawing} fileName={`bouquet-${year}`} />
            <p className={styles.small}>The picture shows your flowers and the year, not the names of your habits.</p>
            <Link to={`/growth/year/${Number(year) - 1}`}>{Number(year) - 1}</Link>
          </>
        )}
        <Link to="/growth">Back to Growth</Link>
      </div>
    </Page>
  );
}
