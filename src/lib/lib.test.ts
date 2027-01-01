import { formatDay } from './dates';
import { drawPlant, growthStage, plantKinds, stages, drawBouquet } from './flora';
import flowersMigration from '../../supabase/migrations/20270101133552_flowers.sql?raw';

test('formatDay writes the local weekday, month and day', () => {
  expect(formatDay(new Date(2026, 11, 31, 23, 59))).toBe('Thursday, December 31');
  expect(formatDay(new Date(2027, 0, 1, 0, 0))).toBe('Friday, January 1');
});

test('the database allows exactly the flowers the app can draw', () => {
  const list = flowersMigration.split('check (plant in (')[1]?.split('))')[0] ?? '';
  const allowed = [...list.matchAll(/'(\w+)'/g)].map((match) => match[1]);
  expect(allowed.sort()).toEqual([...plantKinds].sort());
});

test('every flower has its own bud and bloom, and no broken numbers', () => {
  const seen = new Set<string>();
  for (const kind of plantKinds) {
    for (const stage of stages) expect(drawPlant(kind, stage)).not.toMatch(/NaN|undefined|Infinity/);
    seen.add(drawPlant(kind, 'bud')).add(drawPlant(kind, 'bloom'));
  }
  expect(plantKinds).toHaveLength(21);
  // Rose, peony and others may share a bud shape, but never a whole drawing.
  expect(seen.size).toBe(42);
});

test('only a timer shows the stages between seed and bloom', () => {
  expect(growthStage(false)).toBe('seed');
  expect(growthStage(false, 0)).toBe('sprout');
  expect(growthStage(false, 0.49)).toBe('sprout');
  expect(growthStage(false, 0.5)).toBe('bud');
  expect(growthStage(true, 0.2)).toBe('bloom');
});

describe('a bouquet', () => {
  const pieces = (drawing: string) => drawing.split('<g transform').length;

  test('is the same every time, and grows with every bloom of every flower', () => {
    expect(drawBouquet([['lily', 3]])).toBe(drawBouquet([['lily', 3]]));
    for (const kind of plantKinds) {
      expect(pieces(drawBouquet([[kind, 3]])), kind).toBeGreaterThan(pieces(drawBouquet([[kind, 2]])));
    }
  });

  test('can be very large, or empty', () => {
    expect(drawBouquet(plantKinds.map((kind) => [kind, 7]))).not.toMatch(/NaN|undefined/);
    expect(drawBouquet([])).not.toMatch(/NaN|undefined/);
  });
});
