import { Page } from '../../components/Page';
import { RowLink } from '../../components/RowLink';
import styles from './SettingsPage.module.css';

export function SettingsPage() {
  return (
    <Page name="Settings" heading="Settings">
      <section className={styles.section}>
        <h2>What redirection can do</h2>
        <p>
          Apple Shortcuts can open Becoming Juli when you open an app you chose. It is a pause you set up for
          yourself, and you can turn it off at any time.
        </p>
      </section>
      <section className={styles.section}>
        <h2>What it cannot do</h2>
        <p>
          It cannot lock or close another app, and it cannot measure how long you spend there. If a session
          ends while you are in Instagram, Instagram stays open.
        </p>
      </section>
      <section className={styles.section}>
        <h2>Your data</h2>
        <p>This version saves nothing. Sign-in and private storage arrive in Phase 2.</p>
      </section>
      {/* Temporary, for the iPhone Shortcuts test. */}
      <RowLink to="/notification-test" title="Notification test" detail="Temporary. Sends one test notification." />
    </Page>
  );
}
