import { appNames } from '../../lib/apps';
import type { HabitStart } from './HabitForm';
import type { Habit } from './useHabits';

const apps = [...appNames.keys()];

type Start = {
  key: string;
  title: string;
  detail: string;
  values: HabitStart;
  /** You already have one like it, so it is not offered again. */
  taken: (habit: Habit) => boolean;
};

/** Habits with their form filled in. Only a suggestion: you can change everything, and nothing is added by itself. */
export const starts: Start[] = [
  {
    key: 'morning',
    title: 'Morning Brief',
    detail: 'Write your priorities before the day begins. Social media waits for it.',
    taken: ({ verification }) => verification === 'plan',
    values: {
      name: 'Morning Brief',
      plant: 'sunflower',
      duration_minutes: 10,
      verification: 'plan',
      hold_from: '00:00',
      hold_apps: apps.filter((app) => app !== 'whatsapp'),
    },
  },
  {
    key: 'evening',
    title: 'Evening Debrief',
    detail: 'Look back, and choose what moves to tomorrow. Every app waits for it from 21:30.',
    taken: ({ verification }) => verification === 'review',
    values: {
      name: 'Evening Debrief',
      plant: 'lavender',
      duration_minutes: 10,
      verification: 'review',
      // At 21:30 the day is almost over, so sessions by day must not wait for it
      required: false,
      hold_from: '21:30',
      hold_apps: apps,
    },
  },
  {
    key: 'month',
    title: 'Monthly Review',
    detail: 'A few words about the month that passed, on the first Monday of each month.',
    taken: ({ repeats }) => repeats.startsWith('month') || repeats === 'every_months',
    values: {
      name: 'Monthly Review',
      plant: 'peony',
      duration_minutes: 30,
      verification: 'reflection',
      required: false,
      repeats: 'month_weekday',
      repeat_week: 1,
      weekdays: [1],
    },
  },
];
