import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/Button';
import styles from '../settings/SettingsPage.module.css';
import { pushKey, turnOffPush, turnOnPush, type PushState } from './push';
import { usePush } from './usePush';

const explanations: Record<PushState['status'], string> = {
  unsupported: 'Not available here. On iPhone, open Becoming Juli from its Home Screen icon.',
  blocked: 'Notifications are turned off for Becoming Juli. You can allow them in your device’s settings.',
  off: 'One silent message when your minutes are up. No alarm, and it cannot close another app.',
  on: 'On for this device. One silent message, up to about a minute late.',
};

export function NotificationSection() {
  const queryClient = useQueryClient();
  const push = usePush();
  const change = useMutation({
    mutationFn: (state: PushState) =>
      state.status === 'off'
        ? turnOnPush(state.manager)
        : state.status === 'on'
          ? turnOffPush(state.subscription)
          : Promise.resolve(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['push'] }),
  });
  if (!pushKey) return null;

  const state = push.data;
  const status = state?.status;
  return (
    <section className={styles.section}>
      <h2>When a session ends</h2>
      <p>
        {status
          ? explanations[status]
          : push.isError
            ? 'This could not be checked. Close the app and open it again.'
            : 'Checking.'}
      </p>
      {state && (status === 'on' || status === 'off') && (
        <div>
          <Button variant="quiet" disabled={change.isPending} onClick={() => change.mutate(state)}>
            {status === 'on' ? 'Turn off on this device' : 'Tell me when it ends'}
          </Button>
        </div>
      )}
      {change.isError && status !== 'blocked' && (
        <p role="alert">That did not work. Check your connection and try again.</p>
      )}
    </section>
  );
}
