import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { Plant } from '../components/Plant';
import type { PlantKind } from '../lib/flora';
import { SessionOver } from '../features/notifications/SessionOver';
import { usePush } from '../features/notifications/usePush';
import styles from './Layout.module.css';
import { sectionOf, sections } from './sections';

const links: { to: string; label: string; icon: IconName }[] = [
  { to: '/today', label: 'Today', icon: 'today' },
  { to: '/habits', label: 'Habits', icon: 'habits' },
  { to: '/wallet', label: 'Wallet', icon: 'wallet' },
  { to: '/growth', label: 'Growth', icon: 'growth' },
  { to: '/journal', label: 'Journal', icon: 'journal' },
];

const behind: PlantKind[] = [
  'cosmos',
  'lavender',
  'peony',
  'daisy',
  'tulip',
  'poppy',
  'hydrangea',
  'sunflower',
  'rose',
  'lily',
];

/** The frame around every page: a bottom bar on iPhone, a journal with divider tabs on larger screens. */
export function Layout() {
  const shell = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const lastPath = useRef(pathname);
  usePush();

  // Remember the section before this one, to know which way the page should turn.
  const section = sectionOf(pathname);
  const [opened, setOpened] = useState({ section, turn: '' });
  if (opened.section !== section) {
    const forward = sections.indexOf(section) > sections.indexOf(opened.section);
    setOpened({ section, turn: forward ? 'forward' : 'back' });
  }

  // A browser moves focus when a page loads. We never load a new page, so after
  // each navigation we move it ourselves; screen readers then start at the content.
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  // On iPhone the colored paper reaches the top edge, so the status bar takes the same color.
  useEffect(() => {
    const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!bar || !shell.current) return;
    const before = bar.content;
    bar.content = getComputedStyle(shell.current).getPropertyValue('--top').trim() || before;
    return () => {
      bar.content = before;
    };
  }, [section]);

  return (
    <div ref={shell} className={styles.shell} data-section={section}>
      <header className={styles.top}>
        <p className={styles.wordmark}>
          Becoming You <span>A life in bloom</span>
        </p>
        <Link to="/settings" className={styles.settings} aria-label="Settings">
          <Icon name="settings" />
        </Link>
      </header>
      <nav className={styles.nav} aria-label="Main">
        {links.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            data-section={to.slice(1)}
            data-open={to === `/${section}` || undefined}
            className={styles.link}
          >
            <Icon name={icon} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className={styles.flowers} aria-hidden="true">
        {behind.map((kind) => (
          <Plant key={kind} kind={kind} stage="bloom" />
        ))}
      </div>
      <div className={styles.book}>
        <main ref={main} tabIndex={-1} className={styles.main}>
          <SessionOver />
          <Outlet />
        </main>
        <span className={styles.ribbon} aria-hidden="true" />
        {/* A blank leaf that turns over the page. The new key starts it again for each section. */}
        {opened.turn && (
          <span
            key={section}
            className={styles.leaf}
            data-turn={opened.turn}
            aria-hidden="true"
            onAnimationEnd={() => setOpened({ section, turn: '' })} // or it would turn again when the window changes size
          />
        )}
      </div>
      <ScrollRestoration />
    </div>
  );
}
