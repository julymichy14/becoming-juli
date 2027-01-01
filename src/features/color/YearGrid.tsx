import { formatDay, fromDay } from '../../lib/dates';
import { countMoods, moodOf } from './moods';
import styles from './Color.module.css';
import type { ColorDay } from './useColor';

const months = [...'JFMAMJJASOND'];
const two = (n: number) => String(n).padStart(2, '0');

/**
 * One square for every day. Standing, each month is a column; lying down, for the open book, each month is a row.
 * The list beside it says the same in words.
 */
export function YearGrid({ year, days, wide = false }: { year: string; days: ColorDay[]; wide?: boolean }) {
  const byDay = new Map(days.map((entry) => [entry.day, entry]));
  const place = (month: number, day: number) =>
    wide ? { x: 16 + day * 14.6, y: 16 + month * 19 } : { x: 18 + month * 19, y: 16 + day * 14.6 };
  const size = wide ? { width: 12.6, height: 17 } : { width: 17, height: 12.6 };
  return (
    <svg
      viewBox={wide ? '0 0 470 246' : '0 0 250 470'}
      className={wide ? styles.wide : styles.grid}
      role="img"
      aria-label={`${year} in color. ${countMoods(days) || 'No colors yet'}.`}
    >
      {months.map((letter, month) => {
        const { x, y } = place(month, 0);
        return wide ? (
          <text key={month} x={11} y={y + 12} textAnchor="end">
            {letter}
          </text>
        ) : (
          <text key={month} x={x + 8} y={10} textAnchor="middle">
            {letter}
          </text>
        );
      })}
      {[1, 5, 10, 15, 20, 25, 30].map((number) => {
        const { x, y } = place(0, number - 1);
        return wide ? (
          <text key={number} x={x + 6} y={11} textAnchor="middle">
            {number}
          </text>
        ) : (
          <text key={number} x={12} y={y + 7.6} textAnchor="end">
            {number}
          </text>
        );
      })}
      {months.flatMap((_, month) =>
        // Day 0 of the next month is the last day of this one.
        Array.from({ length: new Date(Number(year), month + 1, 0).getDate() }, (_, i) => {
          const day = `${year}-${two(month + 1)}-${two(i + 1)}`;
          const entry = byDay.get(day);
          const mood = entry && moodOf(entry.mood);
          return (
            <rect
              key={day}
              {...place(month, i)}
              {...size}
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
