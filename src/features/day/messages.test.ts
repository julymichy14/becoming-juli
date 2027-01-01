import { expect, test } from 'vitest';
import { eveningMessage, morningMessage, readPriorities } from './messages';

const done = { id: '1', words: 'Study', done_at: '2027-01-02T10:00:00Z' };
const open = { id: '2', words: 'Edit the reel', done_at: null };

test('a pasted answer becomes one priority for each line', () => {
  const answer = `**For the app:**
\`\`\`
1. **Finish the essay** · by 18:00
- Call [the office](https://example.test/a)
☐ Study
- [ ] 3 reels for Sunday
10:00 dentist
\`\`\`
| Time | What |
# Your day

- Study`;
  expect(readPriorities(answer, ['10:00 dentist'])).toEqual([
    'Finish the essay · by 18:00',
    'Call the office',
    'Study',
    '3 reels for Sunday',
  ]);
  expect(readPriorities('a'.repeat(300))[0]).toHaveLength(200);
  expect(readPriorities(' \n\n')).toEqual([]);
});

test('the messages say what is done and open, and notes only when they are given', () => {
  expect(morningMessage([])).not.toContain('Already in my app');
  expect(morningMessage([open])).toContain('Already in my app for today:\n- Edit the reel');
  expect(eveningMessage([done, open])).toContain('Done today:\n- Study\n\nStill open:\n- Edit the reel');
  expect(eveningMessage([done])).not.toContain('Still open');
  expect(eveningMessage([done])).not.toContain('notes');
  expect(eveningMessage([done], ' Filmed \n')).toMatch(/My notes of the day:\nFilmed$/);
});
