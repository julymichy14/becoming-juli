import { Page } from '../../components/Page';
import { RowLink } from '../../components/RowLink';
import { DownloadSection } from './DownloadSection';
import { GardenSection } from '../garden/GardenSection';
import { NotificationSection } from '../notifications/NotificationSection';
import { AboutYouSection } from './AboutYouSection';
import { AccountSection } from './AccountSection';
import styles from './SettingsPage.module.css';
import { TimezoneSection } from './TimezoneSection';
import { WalletSection } from './WalletSection';

export function SettingsPage() {
  return (
    <Page name="Settings" heading="Settings" note="the quiet page at the back" flower="eucalyptus">
      <RowLink to="/apps" title="Your apps" detail="What comes before Instagram and the others." />
      <RowLink to="/connect" title="Connect your iPhone" detail="Let a shortcut ask before an app opens." />
      <AccountSection />
      <AboutYouSection />
      <GardenSection />
      <TimezoneSection />
      <WalletSection />
      <NotificationSection />
      <DownloadSection />
      <section className={styles.section}>
        <h2>What redirection can do</h2>
        <p>
          Apple Shortcuts can open Becoming You when you open an app you chose. It is a pause you set up for yourself,
          and you can turn it off at any time.
        </p>
      </section>
      <section className={styles.section}>
        <h2>What it cannot do</h2>
        <p>
          It cannot lock or close another app, and it cannot measure how long you spend there. If a session ends while
          you are in Instagram, Instagram stays open.
        </p>
      </section>
    </Page>
  );
}
