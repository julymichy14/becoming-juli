import { formatDay, fromDay } from '../../lib/dates';
import { countMoods, moodOf } from './moods';
import styles from './Color.module.css';
import type { ColorDay } from './useColor';

const months = [...'JFMAMJJASOND'];
const two = (n: number) => String(n).padStart(2, '0');

/** One square for every day: a column for each month. The list beside it says the same in words. */
export function YearGrid({ year, days }: { year: string; days: ColorDay[] }) {
  const byDay = new Map(days.map((entry) => [entry.day, entry]));
  return (
    <svg
      viewBox="0 0 250 470"
      className={styles.grid}
      role="img"
      aria-label={`${year} in color. ${countMoods(days) || 'No colors yet'}.`}
    >
      {months.map((letter, month) => (
        <text key={month} x={26 + month * 19} y={10} textAnchor="middle">
          {letter}
        </text>
      ))}
      {[1, 5, 10, 15, 20, 25, 30].map((number) => (
        <text key={number} x={12} y={12 + number * 14.6 - 3} textAnchor="end">
          {number}
        </text>
      ))}
      {months.flatMap((_, month) =>
        // Day 0 of the next month is the last day of this one.
        Array.from({ length: new Date(Number(year), month + 1, 0).getDate() }, (_, i) => {
          const day = `${year}-${two(month + 1)}-${two(i + 1)}`;
          const entry = byDay.get(day);
          const mood = entry && moodOf(entry.mood);
          return (
            <rect
              key={day}
              x={18 + month * 19}
              y={16 + i * 14.6}
              width={17}
              height={12.6}
              rx={3}
              fill={mood?.color}
              className={mood ? undefined : styles.blank}
            >
              {mood && <title>{`${formatDay(fromDay(day))}: ${mood.name}`}</title>}
            </rect>
          );
        }),
      )}
    </svg>
  );
}
