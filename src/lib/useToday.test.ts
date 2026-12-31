import { act, renderHook } from '@testing-library/react';
import { useToday } from './useToday';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 30));
});
afterEach(() => {
  vi.useRealTimers();
});

test('moves to the next day at midnight', () => {
  const { result } = renderHook(() => useToday());
  expect(result.current.getDate()).toBe(31);
  act(() => vi.advanceTimersByTime(31_000));
  expect(result.current.getDate()).toBe(1);
});

test('catches up when the app returns after being asleep', () => {
  const { result } = renderHook(() => useToday());
  vi.setSystemTime(new Date(2027, 0, 2, 8, 0)); // time passed, but no timer ran
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(result.current.getDate()).toBe(2);
});
