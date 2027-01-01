/**
 * The little test before the color: how much was each of these true today? Two sentences belong to each color.
 * They are mixed, and say no color, so you do not answer towards one. Made for this app, not a medical test.
 */
export const sentences = [
  { mood: 'joyful', text: 'I laughed, or enjoyed something.' },
  { mood: 'stressed', text: 'It was more than I could manage.' },
  { mood: 'calm', text: 'I did things without hurry.' },
  { mood: 'sad', text: 'I felt down, or close to tears.' },
  { mood: 'loved', text: 'I felt close to someone.' },
  { mood: 'tired', text: 'My body needed rest.' },
  { mood: 'calm', text: 'My mind was quiet.' },
  { mood: 'joyful', text: 'Something made me excited or proud.' },
  { mood: 'tired', text: 'Small things cost me a lot of energy.' },
  { mood: 'loved', text: 'I felt cared for.' },
  { mood: 'sad', text: 'Something hurt, or I missed someone.' },
  { mood: 'stressed', text: 'I was worried or tense.' },
];

/** Worth 0, 1, 2 and 3 points. */
export const answers = ['Not at all', 'A little', 'Quite a bit', 'A lot'];

export const mostPoints = 2 * (answers.length - 1); // for one color

/**
 * The points of each color, and the strongest one. Several when they are equal, and none when nothing was
 * stronger than "a little". `given` has one answer for each sentence; null until all are answered.
 */
export function readTest(given: (number | undefined)[]) {
  const points: Record<string, number> = {};
  for (const [i, { mood }] of sentences.entries()) {
    const answer = given[i];
    if (answer === undefined) return null;
    points[mood] = (points[mood] ?? 0) + answer;
  }
  const most = Math.max(...Object.values(points));
  return { points, strongest: most > 2 ? Object.keys(points).filter((mood) => points[mood] === most) : [] };
}
