import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { pageAbove } from '../app/sections';
import type { PlantKind } from '../lib/flora';
import { Icon } from './Icon';
import styles from './Page.module.css';
import { Leaves } from './Leaves';
import { Plant } from './Plant';
import { SectionMenu } from './SectionMenu';

type Props = {
  /** Short name for the top bar and the browser tab. */
  name: string;
  /** Extra text for the top bar, used by Today for the date. */
  bar?: string;
  heading: string;
  /** A few handwritten words under the heading. */
  note?: string;
  /** What belongs on the colored paper, such as the garden. In the open book this is the left page. */
  lead?: ReactNode;
  /** A flower for the left page, drawn only where there is room for it. */
  flower?: PlantKind;
  /** In the open book this is the right page. */
  children: ReactNode;
};

export function Page({ name, bar = name, heading, note, lead, flower, children }: Props) {
  const above = pageAbove(useLocation().pathname);

  useEffect(() => {
    document.title = `${name} · Becoming You`;
  }, [name]);

  return (
    <div className={styles.spread}>
      <div className={styles.sheet}>
        <header className={styles.bar}>
          {above ? (
            <Link to={above.to} className={styles.back} aria-label={`Back: ${above.name}`}>
              <svg viewBox="0 0 12 20" aria-hidden="true">
                <path d="M10 2 2 10l8 8" />
              </svg>
              {above.name}
            </Link>
          ) : (
            <span>{bar}</span>
          )}
          {/* Larger screens have Settings above the book, so CSS hides this link there. */}
          <Link to="/settings" className={styles.settings} aria-label="Settings">
            <Icon name="settings" />
          </Link>
        </header>
        <SectionMenu />
        <h1>{heading}</h1>
        {note && <p className={styles.note}>{note}</p>}
        {lead}
        {flower && (
          <div className={styles.flower}>
            <Plant kind={flower} stage="bloom" />
          </div>
        )}
      </div>
      <Leaves>{children}</Leaves>
    </div>
  );
}
