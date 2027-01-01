/**
 * The six colors of a day. The database knows the same names.
 * Checked so that every pair stays different with color blindness too (the dataviz palette validator).
 */
export const moods = [
  { id: 'joyful', name: 'Joyful', color: '#cfb418' },
  { id: 'loved', name: 'Loved', color: '#f08fb5' },
  { id: 'calm', name: 'Calm', color: '#589141' },
  { id: 'tired', name: 'Tired', color: '#b069d4' },
  { id: 'sad', name: 'Sad', color: '#0e598a' },
  { id: 'stressed', name: 'Stressed', color: '#8a341a' },
];

export const moodOf = (id: string) => moods.find((mood) => mood.id === id);

/** "Calm: 12 days, Sad: 1 day", for the colors that were used. */
export function countMoods(days: { mood: string }[]) {
  return moods
    .map(({ name, id }) => ({ name, count: days.filter((day) => day.mood === id).length }))
    .filter(({ count }) => count > 0)
    .map(({ name, count }) => `${name}: ${count} ${count === 1 ? 'day' : 'days'}`)
    .join(', ');
}
