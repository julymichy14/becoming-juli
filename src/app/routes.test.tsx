import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from './routes';

function open(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

beforeAll(() => {
  window.scrollTo = () => {}; // jsdom has no scrolling
});

test.each([
  ['/', 'A clear page for today', 'Today'],
  ['/today', 'A clear page for today', 'Today'],
  ['/habits', 'Habits that are entirely yours', 'Habits'],
  ['/wallet', 'Minutes you earn, then choose to spend', 'Wallet'],
  ['/growth', 'Look back without keeping score', 'Growth'],
  ['/journal', 'A quiet place to write', 'Journal'],
  ['/settings', 'Settings', 'Settings'],
  ['/nope', 'Nothing grows on this page', 'Not found'],
])('%s shows its page and title', async (path, heading, title) => {
  open(path);
  expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  expect(document.title).toBe(`${title} · Becoming Juli`);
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

  test.each(['/gate', '/gate?app=Send+money+to+me', '/gate?app=constructor'])(
    '%s never shows text from the link',
    (path) => {
      open(path);
      expect(screen.getByRole('heading', { name: 'That app can wait a moment' })).toBeInTheDocument();
    },
  );
});
