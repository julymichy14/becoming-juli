import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router';
import buttonStyles from '../../components/Button.module.css';
import { Plant } from '../../components/Plant';
import { appNames } from '../../lib/apps';
import styles from './GatePage.module.css';

/**
 * Where the iPhone shortcut sends you. It may open in Safari, where you are not
 * signed in, so it must work without an account and show nothing personal.
 */
export function GatePage() {
  const [params] = useSearchParams();
  // Only names on this list are shown, so a crafted link cannot put its own words on the page.
  const app = appNames.get(params.get('app') ?? '') ?? 'That app';
  const isOver = params.get('session') === 'over'; // from the notification

  useEffect(() => {
    document.title = 'A pause · Becoming Juli';
  }, []);

  return (
    <main className={styles.gate}>
      <Plant kind="fern" className={styles.plant} />
      <div>
        <h1>{isOver ? 'Your minutes are up' : `${app} can wait a moment`}</h1>
        <p className={styles.text}>
          {isOver
            ? 'The time you set aside has ended. What would you like next?'
            : 'You asked for a pause here, so you could choose what comes next.'}
        </p>
      </div>
      <div className={styles.actions}>
        <Link to="/today" className={buttonStyles.main}>
          See today
        </Link>
        <p className={styles.note}>This is a pause you chose, not a lock. You can turn it off in Shortcuts.</p>
      </div>
    </main>
  );
}
