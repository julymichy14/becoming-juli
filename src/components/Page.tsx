import { useEffect, useRef, type ReactNode, type WheelEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { pageAbove } from '../app/sections';
import type { PlantKind } from '../lib/flora';
import { Icon } from './Icon';
import styles from './Page.module.css';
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
  const { pathname } = useLocation();
  const above = pageAbove(pathname);
  const scroller = useRef<HTMLDivElement>(null); // in the open book only the right page scrolls

  // Another address starts at the top
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [pathname]);

  // These keys scroll the right page without clicking on it first. Inside it, the browser does that by itself.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const box = scroller.current;
      if (!box || box.scrollHeight <= box.clientHeight || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, button, a, summary'))
        return;
      const by = { ArrowDown: 60, ArrowUp: -60, PageDown: box.clientHeight * 0.9, PageUp: box.clientHeight * -0.9 }[
        event.key
      ];
      if (!by) return;
      event.preventDefault();
      box.scrollBy({ top: by });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // So does the trackpad above the flower, unless the left page has something to scroll itself
  const onWheel = ({ currentTarget: left, deltaY, ctrlKey }: WheelEvent) => {
    if (!ctrlKey && left.scrollHeight <= left.clientHeight + 1) scroller.current?.scrollBy({ top: deltaY });
  };

  useEffect(() => {
    document.title = `${name} · Becoming You`;
  }, [name]);

  return (
    <div className={styles.spread}>
      <div className={styles.sheet} onWheel={onWheel}>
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
      <div className={styles.page}>
        <div ref={scroller} className={styles.scroller}>
          {children}
        </div>
      </div>
    </div>
  );
}
