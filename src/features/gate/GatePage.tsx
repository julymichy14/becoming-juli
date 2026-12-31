import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router';
import buttonStyles from '../../components/Button.module.css';
import { Plant } from '../../components/Plant';
import styles from './GatePage.module.css';

// Only names on this list are shown, so a crafted link cannot put its own words on the page.
// A Map, not an object, so a key like "constructor" is not found by accident.
const appNames = new Map([
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['pinterest', 'Pinterest'],
  ['youtube', 'YouTube'],
  ['whatsapp', 'WhatsApp'],
]);

/**
 * Where the iPhone shortcut sends you. It may open in Safari, where you are not
 * signed in, so it must work without an account and show nothing personal.
 */
export function GatePage() {
  const [params] = useSearchParams();
  const app = appNames.get(params.get('app') ?? '') ?? 'That app';

  useEffect(() => {
    document.title = 'A pause · Becoming Juli';
  }, []);

  return (
    <main className={styles.gate}>
      <Plant kind="fern" className={styles.plant} />
      <div>
        <h1>{app} can wait a moment</h1>
        <p className={styles.text}>You asked for a pause here, so you could choose what comes next.</p>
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
