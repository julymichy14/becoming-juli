import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { SessionOver } from './SessionOver';

afterEach(() => void Reflect.deleteProperty(navigator, 'serviceWorker'));

test('a tapped notification shows a note, and leaves the page alone', async () => {
  const worker = new EventTarget();
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: worker });
  render(
    <MemoryRouter>
      <SessionOver />
      <input aria-label="Half written" />
    </MemoryRouter>,
  );
  await userEvent.type(screen.getByLabelText('Half written'), 'My habit');
  act(() => void worker.dispatchEvent(new MessageEvent('message', { data: 'session-over' })));

  expect(screen.getByRole('link', { name: 'Take a pause' })).toHaveAttribute('href', '/gate?session=over');
  expect(screen.getByLabelText('Half written')).toHaveValue('My habit');
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
