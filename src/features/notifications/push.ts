import { supabase } from '../../lib/supabase';

/** Public by design. Without it, the app simply does not offer notifications. */
export const pushKey = import.meta.env.VITE_PUSH_PUBLIC_KEY;

export type PushState =
  | { status: 'unsupported' | 'blocked' }
  | { status: 'off'; manager: PushManager }
  | { status: 'on'; subscription: PushSubscription };

async function save(subscription: PushSubscription) {
  const { error } = await supabase.rpc('save_push_device', { p_endpoint: subscription.endpoint });
  if (error) throw error;
}

/** The part of the app that runs while it is closed. Right after installing, it needs a moment. */
const ready = () =>
  Promise.race([navigator.serviceWorker.ready, new Promise<null>((done) => setTimeout(() => done(null), 5000))]);

/** What is true on this device now. If it is on, saves its address again in case the browser changed it. */
export async function readPush(): Promise<PushState> {
  // On iPhone these exist only in the installed app.
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return { status: 'unsupported' };
  }
  if (Notification.permission === 'denied') return { status: 'blocked' };
  const registration = await ready();
  if (!registration) return { status: 'unsupported' };
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return { status: 'off', manager: registration.pushManager };
  await save(subscription).catch(() => {}); // no connection: it is still on, and is saved next time
  return { status: 'on', subscription };
}

/** Call this first thing in a tap: iPhone asks for permission only then. */
export async function turnOnPush(manager: PushManager) {
  const subscription = await manager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKey });
  try {
    await save(subscription);
  } catch (error) {
    await subscription.unsubscribe(); // otherwise it would look on, but stay silent
    throw error;
  }
}

export async function turnOffPush(subscription: PushSubscription) {
  const { error } = await supabase.rpc('remove_push_device', { p_endpoint: subscription.endpoint });
  if (error) throw error;
  await subscription.unsubscribe();
}

/**
 * A signed-out device stays quiet. By now we may not tell the database anymore, and need not:
 * the address stops working, and the sender forgets addresses that do not work.
 */
export async function silenceDevice() {
  const registration = await navigator.serviceWorker?.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  await subscription?.unsubscribe();
}
