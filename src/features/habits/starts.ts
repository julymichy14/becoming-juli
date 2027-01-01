import { appNames } from '../../lib/apps';
import type { HabitStart } from './HabitForm';

const apps = [...appNames.keys()];

/** Habits with their form filled in. Only a suggestion: you can change everything, and nothing is added by itself. */
export const starts: { key: string; title: string; detail: string; values: HabitStart }[] = [
  {
    key: 'morning',
    title: 'Morning Brief',
    detail: 'Write your priorities before the day begins. Social media waits for it.',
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
];
