import type { Priority } from './useDay';

const list = (title: string, priorities: Priority[]) =>
  priorities.length === 0 ? [] : ['', title, ...priorities.map(({ words }) => `- ${words}`)];

/** What you paste in Claude in the morning. */
export const morningMessage = (priorities: Priority[]) =>
  [
    'Good morning! Please give me my morning brief.',
    ...list('Already in my app for today:', priorities),
    '',
    'End with my priorities for the app, one on each line.',
  ].join('\n');

/** What you paste in Claude in the evening. Notes only go along when you chose that. */
export const eveningMessage = (priorities: Priority[], notes = '') =>
  [
    'Good evening! Let us do my evening debrief.',
    ...list(
      'Done today:',
      priorities.filter(({ done_at }) => done_at),
    ),
    ...list(
      'Still open:',
      priorities.filter(({ done_at }) => !done_at),
    ),
    ...(notes.trim() ? ['', 'My notes of the day:', notes.trim()] : []),
  ].join('\n');

/** Turns a pasted answer into priorities: one for each line, without bullets, numbers or bold, and none twice. */
export function readPriorities(text: string, already: string[] = []): string[] {
  const lines = text
    .split('\n')
    .filter((line) => !/^\s*(#|\||```)/.test(line)) // headings, tables and code marks
    .map((line) =>
      line
        .replace(/^\s*([-*•→]\s+|\d+[.)]\s+)?(\[[ x]\]\s*|[☐☑]\s*)?/i, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // a link keeps only its words
        .replace(/\*\*|`/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 200)
        .trim(),
    )
    .filter((line) => line && !line.endsWith(':'));
  return [...new Set(lines)].filter((line) => !already.includes(line));
}
