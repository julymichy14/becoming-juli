import { useState } from 'react';
import { Button } from '../../components/Button';
import { appNames } from '../../lib/apps';
import { formatTimeLeft } from '../focus/time';
import { useMsLeft } from '../focus/useFocusTimer';
import { describeChangeError } from '../habits/useChange';
import { useEndSession, type Session } from './useWallet';
import styles from './WalletPage.module.css';

export function SessionRunning({ session, offline }: { session: Session; offline: boolean }) {
  const msLeft = useMsLeft(session);
  const end = useEndSession();
  const [error, setError] = useState('');

  return (
    <div className={styles.running}>
      <p role="timer" className={styles.time}>
        {formatTimeLeft(msLeft)}
      </p>
      {msLeft === 0 ? (
        <p role="status">
          {offline ? 'Your minutes are up. This page updates when you reconnect.' : 'Your minutes are up.'}
        </p>
      ) : (
        <>
          <p>
            {session.apps.length > 0 && `For ${session.apps.map((app) => appNames.get(app) ?? app).join(', ')}. `}
            Nothing closes when this ends. Stopping is your choice.
          </p>
          <Button
            onClick={async () => {
              if (end.isPending) return;
              setError('');
              try {
                await end.mutateAsync(session.id);
              } catch (e) {
                setError(describeChangeError(e));
              }
            }}
          >
            End now
          </Button>
          <p>The whole minutes that are left go back to your wallet.</p>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
