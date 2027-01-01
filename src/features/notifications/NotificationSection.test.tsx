import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { supabase } from '../../lib/supabase';
import { NotificationSection } from './NotificationSection';
import { silenceDevice } from './push';

vi.mock('../../lib/supabase', () => ({
  sessionKey: 'becoming-juli-session',
  supabase: { auth: { onAuthStateChange: vi.fn() }, rpc: vi.fn().mockResolvedValue({ error: null }) },
}));

const device = { p_endpoint: 'https://web.push.apple.com/a' };
let subscription: { endpoint: string; unsubscribe: () => Promise<boolean> } | null;
const subscribe = vi.fn(async () => {
  subscription = { endpoint: device.p_endpoint, unsubscribe: async () => ((subscription = null), true) };
  return subscription;
});

function open({ permission = 'default', worker = true } = {}) {
  vi.stubGlobal('Notification', { permission });
  vi.stubGlobal('PushManager', class {});
  const registration = { active: {}, pushManager: { subscribe, getSubscription: async () => subscription } };
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      ready: worker ? Promise.resolve(registration) : new Promise(() => {}),
      getRegistration: async () => registration,
    },
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NotificationSection />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  subscription = null;
  vi.clearAllMocks();
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'serviceWorker');
});

test('asks only after a tap, then can be turned off again', async () => {
  open();
  const on = await screen.findByRole('button', { name: 'Tell me when it ends' });
  expect(subscribe).not.toHaveBeenCalled();
  await userEvent.click(on);
  await userEvent.click(await screen.findByRole('button', { name: 'Turn off on this device' }));
  expect(supabase.rpc).toHaveBeenCalledWith('save_push_device', device);
  expect(await screen.findByRole('button', { name: 'Tell me when it ends' })).toBeInTheDocument();
  expect(supabase.rpc).toHaveBeenLastCalledWith('remove_push_device', device);
});

test('explains a block, and an app that is not installed', async () => {
  open({ permission: 'denied' });
  expect(await screen.findByText(/turned off for Becoming Juli/)).toBeInTheDocument();
  open({ worker: false });
  expect(await screen.findByText(/Home Screen icon/, {}, { timeout: 7000 })).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
}, 10_000);

test('without a connection it still knows that it is on', async () => {
  vi.mocked(supabase.rpc).mockResolvedValueOnce({ error: { message: 'offline' } } as never);
  await subscribe();
  open();
  expect(await screen.findByRole('button', { name: 'Turn off on this device' })).toBeInTheDocument();
});

test('if turning on cannot be saved, it says so and stays off', async () => {
  vi.mocked(supabase.rpc).mockResolvedValueOnce({ error: { message: 'offline' } } as never);
  open();
  await userEvent.click(await screen.findByRole('button', { name: 'Tell me when it ends' }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(subscription).toBeNull();
});

test('signing out makes the device quiet', async () => {
  open();
  await subscribe();
  await silenceDevice();
  expect(subscription).toBeNull();
});
