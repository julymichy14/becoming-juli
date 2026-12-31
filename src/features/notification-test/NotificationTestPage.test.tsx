import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { NotificationTestPage } from './NotificationTestPage';

const open = () =>
  render(
    <MemoryRouter>
      <NotificationTestPage />
    </MemoryRouter>,
  );

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'serviceWorker');
});

test('explains itself where notifications are unavailable', () => {
  open();
  expect(screen.getByText(/open Becoming Juli from its Home Screen icon/)).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('asks only after a tap, then sends', async () => {
  const requestPermission = vi.fn().mockResolvedValue('granted');
  const showNotification = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('Notification', { permission: 'default', requestPermission });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { ready: Promise.resolve({ showNotification }) },
  });

  open();
  expect(requestPermission).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Allow notifications' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Send test notification' }));

  expect(showNotification).toHaveBeenCalledWith('Juli test', expect.anything());
  expect(await screen.findByText('Sent.')).toBeInTheDocument();
});
