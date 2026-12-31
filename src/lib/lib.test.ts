import { plants, pointOnStem, type Stem } from './botanicals';
import { formatDay } from './dates';

test('formatDay writes the local weekday, month and day', () => {
  expect(formatDay(new Date(2026, 11, 31, 23, 59))).toBe('Thursday, December 31');
  expect(formatDay(new Date(2027, 0, 1, 0, 0))).toBe('Friday, January 1');
});

test('pointOnStem starts at the base, ends at the tip and points along the stem', () => {
  const stem: Stem = { from: [10, 100], bend: [10, 50], to: [10, 0] };
  expect(pointOnStem(stem, 0)).toMatchObject({ x: 10, y: 100 });
  expect(pointOnStem(stem, 1)).toMatchObject({ x: 10, y: 0 });
  expect(pointOnStem(stem, 0.5).angle).toBeCloseTo(0);
});

test('every plant stays inside its drawing area (viewBox 0 -4 84 110 in Plant.tsx)', () => {
  for (const plant of Object.values(plants)) {
    for (const leaf of plant.leaves) {
      const radians = (leaf.angle * Math.PI) / 180;
      const tipX = leaf.x + Math.sin(radians) * leaf.length;
      const tipY = leaf.y - Math.cos(radians) * leaf.length;
      expect(tipX).toBeGreaterThanOrEqual(0);
      expect(tipX).toBeLessThanOrEqual(84);
      expect(tipY).toBeGreaterThanOrEqual(-3);
      expect(tipY).toBeLessThanOrEqual(106);
    }
  }
});
