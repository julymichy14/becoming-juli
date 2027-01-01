import type { ReactNode } from 'react';
import { Plant } from '../../components/Plant';
import styles from './AuthScreen.module.css';

/** The full-screen frame shared by sign-in and new password. */
export function AuthScreen({ heading, intro, children }: { heading: string; intro: string; children: ReactNode }) {
  return (
    <main className={styles.screen}>
      <Plant kind="cosmos" stage="bloom" className={styles.plant} />
      <h1>{heading}</h1>
      <p className={styles.intro}>{intro}</p>
      {children}
    </main>
  );
}
