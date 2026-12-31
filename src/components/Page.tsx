import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from './Icon';
import styles from './Page.module.css';

type Props = {
  /** Short name for the top bar and the browser tab. */
  name: string;
  /** Extra text for the top bar, used by Today for the date. */
  bar?: string;
  heading: string;
  children: ReactNode;
};

export function Page({ name, bar = name, heading, children }: Props) {
  useEffect(() => {
    document.title = `${name} · Becoming Juli`;
  }, [name]);

  return (
    <>
      <header className={styles.bar}>
        <span>{bar}</span>
        {/* On Mac the sidebar already has Settings, so CSS hides this link. */}
        <Link to="/settings" className={styles.settings} aria-label="Settings">
          <Icon name="settings" />
        </Link>
      </header>
      <h1>{heading}</h1>
      {children}
    </>
  );
}
