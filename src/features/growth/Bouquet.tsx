import { useMemo } from 'react';
import { bouquetBox, drawBouquet } from '../../lib/flora';
import type { Week } from './useLetters';

// The ribbon changes from week to week, always in the same order.
const ribbons = ['#d8a5ad', '#b9acc9', '#ead99b', '#98aa86'];

/** The drawing of a week as SVG text: one stem for every habit that was done. */
export function bouquetOf({ week, habits }: Week) {
  const weeks = Math.round(Date.parse(week) / (7 * 86_400_000));
  return drawBouquet(
    habits.map((habit) => [habit.plant, habit.done]),
    ribbons[weeks % ribbons.length],
  );
}

/** Decorative: always say the number of blooms in text as well. */
export function Bouquet({ week, className }: { week: Week; className?: string }) {
  const drawing = useMemo(() => bouquetOf(week), [week]);
  const { x, y, width, height } = bouquetBox;
  return (
    <svg
      viewBox={`${x} ${y} ${width} ${height}`}
      className={className}
      fill="none"
      aria-hidden="true"
      // Safe: this text comes only from flora.ts, never from anything a person typed.
      dangerouslySetInnerHTML={{ __html: drawing }}
    />
  );
}
