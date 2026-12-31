import { useState } from 'react';
import { Button } from '../../components/Button';
import { describeAuthError } from '../auth/authErrors';
import { signOut, useAuth } from '../auth/authStore';
import styles from './SettingsPage.module.css';

export function AccountSection() {
  const { user } = useAuth();
  const [error, setError] = useState('');

  async function handleSignOut() {
    const error = await signOut();
    if (error) setError(describeAuthError(error));
  }

  return (
    <section className={styles.section}>
      <h2>Your account</h2>
      <p>Signed in as {user?.email}. Other accounts cannot see what you save.</p>
      <div>
        <Button variant="quiet" onClick={handleSignOut}>
          Sign out on this device
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
