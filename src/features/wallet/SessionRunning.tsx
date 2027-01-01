import { useState } from 'react';
import { Button } from '../../components/Button';
import { appNames } from '../../lib/apps';
import { formatTimeLeft } from '../focus/time';
import { useMsLeft } from '../focus/useFocusTimer';
import { describeChangeError } from '../habits/useChange';
import { useEndSession, type Session } from './useWallet';
import styles from './WalletPage.module.css';

type Props = {
  session: Session;
  /** The minutes it began with. */
  planned: number;
  offline: boolean;
};

export function SessionRunning({ session, planned, offline }: Props) {
  const msLeft = useMsLeft(session);
  const end = useEndSession();
  const [error, setError] = useState('');

  return (
    <div className={styles.running}>
      <p role="timer" className={styles.time}>
        {formatTimeLeft(msLeft)}
      </p>
      {planned <= 60 && <Petals planned={planned} left={Math.ceil(msLeft / 60_000)} />}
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

/** One petal for each minute. The countdown says the same in numbers, so screen readers skip these. */
function Petals({ planned, left }: { planned: number; left: number }) {
  return (
    <div className={styles.petals} aria-hidden="true">
      {Array.from({ length: planned }, (_, i) => (
        <svg key={i} viewBox="-12 -36 24 38" data-spent={i >= left || undefined}>
          <path d="M0 0C-5-5-12-20-8-29-5-35 5-35 8-29 12-20 5-5 0 0Z" />
        </svg>
      ))}
    </div>
  );
}
