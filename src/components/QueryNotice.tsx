import type { UseQueryResult } from '@tanstack/react-query';
import { Button } from './Button';
import styles from './QueryNotice.module.css';

/** What to show while there is nothing to show: loading, offline or failed. */
export function QueryNotice({ query }: { query: UseQueryResult }) {
  if (query.isPaused) return <p className={styles.notice}>You are offline. This appears when you reconnect.</p>;
  if (!query.isError) return <p className={styles.notice}>Loading.</p>;
  return (
    <div className={styles.notice}>
      <p role="alert">This could not be loaded. Check your connection.</p>
      <Button variant="quiet" onClick={() => void query.refetch()}>
        Try again
      </Button>
    </div>
  );
}
