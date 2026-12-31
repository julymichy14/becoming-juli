import { useState } from 'react';
import { Page } from '../../components/Page';
import styles from './NotificationTestPage.module.css';

// TEMPORARY: checks whether iPhone Shortcuts can react to our notifications.
// Delete this folder, its route and its link in SettingsPage after the test.

const messages = {
  unsupported: 'Notifications are not available here. On iPhone, open Becoming Juli from its Home Screen icon.',
  default: 'First, allow notifications. iPhone will ask you to confirm.',
  denied: 'Notifications are turned off. You can turn them on in the iPhone Settings app, under Notifications.',
  granted: 'Notifications are allowed. You can send the test now.',
};

export function NotificationTestPage() {
  const supported = 'Notification' in window && 'serviceWorker' in navigator;
  const [permission, setPermission] = useState<keyof typeof messages>(
    supported ? Notification.permission : 'unsupported',
  );
  const [result, setResult] = useState('');

  async function allow() {
    setPermission(await Notification.requestPermission());
  }

  async function send() {
    try {
      const worker = await navigator.serviceWorker.ready;
      await worker.showNotification('Juli test', { body: 'This is only a test.' });
      setResult('Sent.');
    } catch (error) {
      setResult(`It could not be sent: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  return (
    <Page name="Notification test" heading="Notification test">
      <p className={styles.text}>{messages[permission]}</p>
      {permission === 'default' && (
        <button type="button" className={styles.button} onClick={allow}>
          Allow notifications
        </button>
      )}
      {permission === 'granted' && (
        <button type="button" className={styles.button} onClick={send}>
          Send test notification
        </button>
      )}
      <p className={styles.text} role="status">
        {result}
      </p>
    </Page>
  );
}
