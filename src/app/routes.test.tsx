import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from './routes';

// Start signed in. vi.hoisted runs before the imports above, which read the saved session.
vi.hoisted(() => {
  localStorage.setItem('becoming-juli-session', JSON.stringify({ user: { id: 'a', email: 'a@example.test' } }));
});
// Never contact a server from these tests. This stand-in is an account with no habits.
vi.mock('../lib/supabase', () => {
  const answer = (data: unknown) => Promise.resolve({ data, error: null });
  const query = {
    eq: () => query,
    gte: () => query,
    lte: () => query,
    lt: () => query,
    not: () => query,
    order: () => Object.assign(answer([]), { limit: () => answer([]) }),
    single: () => answer({ timezone: 'UTC', daily_limit_minutes: 60, rollover_cap_minutes: 60 }),
    maybeSingle: () => answer(null),
  };
  return {
    sessionKey: 'becoming-juli-session',
    supabase: {
      auth: { onAuthStateChange: vi.fn() },
      from: () => ({ select: () => query }),
      rpc: (name: string) =>
        Object.assign(
          answer(
            name === 'ensure_today'
              ? '2026-12-31'
              : name === 'month_totals'
                ? [{ month: 1, earned: 0, used: 0, pages: 0 }]
                : name === 'color_today'
                  ? [{ started: null, latest: '2026-12-31', due: null }]
                  : name === 'journal_lock'
                    ? 'none'
                    : [],
          ),
          {
            single: () =>
              answer({ balance: 0, spent_today: 0, daily_limit: 60, rollover_cap: 60, required_left: 0, held: null }),
          },
        ),
    },
  };
});

function open(path: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </QueryClientProvider>,
  );
}

beforeAll(() => {
  window.scrollTo = () => {}; // jsdom has no scrolling
});

test.each([
  ['/', /^Good (morning|afternoon|evening)$/, 'Today'],
  ['/today', /^Good (morning|afternoon|evening)$/, 'Today'],
  ['/habits', 'Habits that are entirely yours', 'Habits'],
  ['/habits/new', 'Plant a new habit', 'New habit'],
  ['/habits/gone', 'Edit habit', 'Edit habit'],
  ['/focus/gone/2026-12-31', 'Focus', 'Focus'],
  ['/wallet', 'Minutes you earn, then choose to spend', 'Wallet'],
  ['/growth', 'Look back without keeping score', 'Growth'],
  ['/growth/2026-12-21', 'There is no letter for this week', 'Sunday Letter'],
  ['/growth/nope', 'There is no letter for this week', 'Sunday Letter'],
  ['/growth/milestones', 'Milestones', 'Milestones'],
  ['/growth/month/2026-12', 'December 2026', 'December 2026'],
  ['/growth/month/2026-13', 'There is no such month', 'Month'],
  ['/growth/year/2026', '2026 in bloom', '2026 in bloom'],
  ['/growth/year/x', 'There is no such year', 'Year'],
  ['/growth/year/2026/statistics', '2026 in statistics', '2026 in statistics'],
  ['/growth/habit/gone', 'This habit has no story yet', 'Habit story'],
  ['/journal', 'A quiet place to write', 'Journal'],
  ['/journal/new', 'What is on your mind?', 'New entry'],
  ['/journal/key', 'A key for your journal', 'Journal key'],
  ['/color', 'My Year in Color', 'My Year in Color'],
  ['/breaks', 'Rest is part of it', 'Breaks'],
  ['/church', 'Be here for a while', 'Church time'],
  ['/settings', 'Settings', 'Settings'],
  ['/apps', 'What comes before each app', 'Your apps'],
  ['/connect', 'Connect your iPhone', 'Connect your iPhone'],
  ['/nope', 'Nothing grows on this page', 'Not found'],
])('%s shows its page and title', async (path, heading, title) => {
  open(path);
  expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  expect(document.title).toBe(`${title} · Becoming You`);
});

test('navigation marks the open page and moves focus to the content', async () => {
  open('/today');
  const nav = within(screen.getByRole('navigation', { name: 'Main' }));
  await userEvent.click(nav.getByRole('link', { name: 'Wallet' }));

  expect(nav.getByRole('link', { name: 'Wallet' })).toHaveAttribute('aria-current', 'page');
  expect(nav.getByRole('link', { name: 'Today' })).not.toHaveAttribute('aria-current');
  expect(screen.getByRole('main')).toHaveFocus();
});

describe('gate', () => {
  test('names an app it knows and has no tabs', () => {
    open('/gate?app=instagram');
    expect(screen.getByRole('heading', { name: 'Instagram can wait a moment' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  test('asks for the color of the day', () => {
    open('/gate?needs=color');
    expect(screen.getByRole('heading', { name: 'Your day is waiting for its color' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Color the day' })).toHaveAttribute('href', '/color');
  });

  test('during church time it says when WhatsApp can be opened again', () => {
    open('/gate?app=whatsapp&needs=church&again=11:45');
    expect(screen.getByText('It is church time until 18:00. Be here for a while.')).toBeInTheDocument();
    expect(screen.getByText(/From 11:45 you can open WhatsApp/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('and only if it is a time', () => {
    open('/gate?app=whatsapp&needs=church&again=call+me');
    expect(screen.queryByText(/call me/)).not.toBeInTheDocument();
  });

  test('says that the mercy hour is over', () => {
    open('/gate?mercy=over');
    expect(screen.getByRole('heading', { name: 'The mercy hour is over' })).toBeInTheDocument();
  });

  test('says that a session is over', () => {
    open('/gate?session=over');
    expect(screen.getByRole('heading', { name: 'Your minutes are up' })).toBeInTheDocument();
  });

  test('offers "anyway" only with a real code', () => {
    open(`/gate?app=whatsapp&needs=habit&pass=${'a'.repeat(64)}`);
    expect(screen.getByText('The habit you chose for WhatsApp comes first.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open WhatsApp for 5 minutes anyway' })).toBeInTheDocument();
  });

  test('has no "anyway" without one', () => {
    open('/gate?app=whatsapp&needs=habit&pass=please');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test.each(['/gate', '/gate?app=Send+money+to+me', '/gate?app=constructor'])(
    '%s never shows text from the link',
    (path) => {
      open(path);
      expect(screen.getByRole('heading', { name: 'That app can wait a moment' })).toBeInTheDocument();
    },
  );
});
