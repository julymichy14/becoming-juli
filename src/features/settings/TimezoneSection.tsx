import { Button } from '../../components/Button';
import styles from './SettingsPage.module.css';
import { useProfile, useSetTimezone } from './useProfile';

const readable = (timezone: string) => timezone.replaceAll('_', ' ');

export function TimezoneSection() {
  const profile = useProfile();
  const setTimezone = useSetTimezone();
  const deviceTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <section className={styles.section}>
      <h2>When your day starts</h2>
      {profile.data ? (
        <p>A new day begins at midnight in {readable(profile.data.timezone)}.</p>
      ) : profile.isError ? (
        <p role="alert">Your timezone could not be loaded. Check your connection.</p>
      ) : (
        <p>{profile.isPaused ? 'You are offline. This appears when you reconnect.' : 'Loading your timezone.'}</p>
      )}
      {profile.data && profile.data.timezone !== deviceTimezone && (
        <div>
          <Button variant="quiet" disabled={setTimezone.isPending} onClick={() => setTimezone.mutate(deviceTimezone)}>
            Use {readable(deviceTimezone)} instead
          </Button>
        </div>
      )}
      {setTimezone.isError && <p role="alert">That was not saved. Check your connection and try again.</p>}
    </section>
  );
}
