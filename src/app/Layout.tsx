import { useEffect, useRef } from 'react';
import { NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { SessionOver } from '../features/notifications/SessionOver';
import { usePush } from '../features/notifications/usePush';
import styles from './Layout.module.css';

const links: { to: string; label: string; icon: IconName; macOnly?: boolean }[] = [
  { to: '/today', label: 'Today', icon: 'today' },
  { to: '/habits', label: 'Habits', icon: 'habits' },
  { to: '/wallet', label: 'Wallet', icon: 'wallet' },
  { to: '/growth', label: 'Growth', icon: 'growth' },
  { to: '/journal', label: 'Journal', icon: 'journal', macOnly: true },
  { to: '/settings', label: 'Settings', icon: 'settings', macOnly: true },
];

/** The frame around every page: tabs along the bottom on iPhone, a sidebar on Mac. */
export function Layout() {
  const main = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const lastPath = useRef(pathname);
  usePush();

  // A browser moves focus when a page loads. We never load a new page, so after
  // each navigation we move it ourselves; screen readers then start at the content.
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className={styles.shell}>
      <main ref={main} tabIndex={-1} className={styles.main}>
        <SessionOver />
        <Outlet />
      </main>
      <nav className={styles.nav} aria-label="Main">
        {links.map(({ to, label, icon, macOnly }) => (
          <NavLink key={to} to={to} className={macOnly ? `${styles.link} ${styles.macOnly}` : styles.link}>
            <Icon name={icon} />
            {label}
          </NavLink>
        ))}
      </nav>
      <ScrollRestoration />
    </div>
  );
}
