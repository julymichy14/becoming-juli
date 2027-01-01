import { reach, swing } from './breeze';

test('a stem bends with the wind, swings and comes to rest', () => {
  let stem = { bend: 0, speed: 0 };
  for (let i = 0; i < 5; i++) stem = swing(stem, 1, 0.05, 16);
  expect(stem.bend).toBeGreaterThan(3);
  for (let i = 0; i < 400; i++) stem = swing(stem, 0, 0.05, 16);
  expect(Math.abs(stem.bend)).toBeLessThan(0.05);
});

test('it never bends too far, even in a storm or after a long pause', () => {
  let stem = { bend: 0, speed: 0 };
  for (let i = 0; i < 300; i++) {
    stem = swing(stem, i % 2 ? 1.4 : -0.2, 0.045, 5000);
    expect(Math.abs(stem.bend)).toBeLessThanOrEqual(14);
  }
});

test('the wind is strong at the cursor and gone far away', () => {
  expect(reach(0)).toBe(1);
  expect(reach(400)).toBeLessThan(0.02);
});
