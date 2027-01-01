import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import styles from './SessionOver.module.css';

/**
 * Shown when you tap the notification while the app is already open. It does not
 * change the page by itself, because you may be halfway through writing something.
 */
export function SessionOver() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const worker = navigator.serviceWorker;
    const listen = ({ data }: MessageEvent) => {
      if (data === 'session-over') setShown(true);
    };
    worker?.addEventListener('message', listen);
    return () => worker?.removeEventListener('message', listen);
  }, []);

  if (!shown) return null;
  return (
    <div role="alert" className={styles.note}>
      <p>Your minutes are up.</p>
      <Link to="/gate?session=over" className={styles.link}>
        Take a pause
      </Link>
      <Button variant="quiet" onClick={() => setShown(false)}>
        Close
      </Button>
    </div>
  );
}
