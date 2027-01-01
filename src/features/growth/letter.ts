import { totals, type Week, type WeekHabit } from './useLetters';

// The letter is made from fixed sentences and the numbers of the week. It says what was
// recorded, and never how the week felt, because the app cannot know that.

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const share = (habit: WeekHabit) => habit.done / habit.planned;

/** "4 hours and 55 minutes" */
export function spell(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && count(hours, 'hour'), rest && count(rest, 'minute')].filter(Boolean).join(' and ') || '0 minutes';
}

/** Done every time it was planned, and planned more than once. */
export const steadyHabits = ({ habits }: Week) => habits.filter((h) => h.planned > 1 && h.done === h.planned);

/** Done less than half of the time, the least done first. */
export const habitsToTend = ({ habits }: Week) =>
  habits.filter((h) => h.planned > 1 && share(h) < 0.5).sort((a, b) => share(a) - share(b) || b.planned - a.planned);

/** What was planned and done in each category. Empty when no habit has one. */
export function byCategory({ habits }: Week) {
  const groups = new Map<string, { done: number; planned: number }>();
  for (const { category, done, planned } of habits) {
    const group = groups.get(category) ?? { done: 0, planned: 0 };
    groups.set(category, { done: group.done + done, planned: group.planned + planned });
  }
  if ([...groups.keys()].every((name) => name === '')) return [];
  return [...groups]
    .map(([name, sums]) => ({ name: name || 'No category', ...sums }))
    .sort((a, b) => b.done - a.done || a.name.localeCompare(b.name));
}

/** One practical idea for next week. */
function suggest(week: Week) {
  const [habit] = habitsToTend(week);
  if (!habit) return 'Nothing needs to change. Next week could look just like this one.';
  const { name, done, planned } = habit;
  if (done === 0) {
    return `${name} was planned ${count(planned, 'time')} and is still a seed. You could choose one day for it next week, or pause it until you want it back.`;
  }
  return `${name} bloomed ${done} of ${count(planned, 'time')}. For next week, you could keep the ${count(done, 'day')} that ${done === 1 ? 'suits' : 'suit'} it best, and let the others rest.`;
}

/** The paragraphs of the letter. `before` is the week before, if there was one. */
export function writeLetter(week: Week, before?: Week): string[] {
  const { done, planned, minutes } = totals(week);
  if (planned === 0) return ['Nothing was planned this week, so there is nothing to count. Rest is part of it.'];

  const last = before && totals(before);
  const comparison =
    last && before.days >= 3 && week.days >= 3 ? ` The week before, it was ${last.done} of ${last.planned}.` : '';
  const opening =
    done === 0
      ? `${count(planned, 'habit was', 'habits were')} planned this week, and none came into bloom. That is part of a garden too.`
      : `This week, ${done} of your ${count(planned, 'planned habit')} came into bloom.`;

  const steady = steadyHabits(week).map((habit) => habit.name);
  const names = new Intl.ListFormat('en-US').format(steady.slice(0, 3));
  return [
    opening + comparison,
    steady.length > 3
      ? `${steady.length} habits bloomed every time they were planned.`
      : steady.length > 0 && `${names} bloomed every time ${steady.length === 1 ? 'it was' : 'they were'} planned.`,
    minutes > 0 && `You gave ${spell(minutes)} to habits with a focus timer.`,
    suggest(week),
  ].filter((paragraph) => typeof paragraph === 'string');
}
