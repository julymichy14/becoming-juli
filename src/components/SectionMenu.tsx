import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { isOpen, pagesIn, sectionOf } from '../app/sections';
import styles from './SectionMenu.module.css';

/** The pages inside the open tab. On a phone it can be swiped sideways. */
export function SectionMenu() {
  const { pathname } = useLocation();
  const list = useRef<HTMLUListElement>(null);
  // Swedish writes dates the way the addresses do: 2027-01-31
  const pages = pagesIn(sectionOf(pathname), new Date().toLocaleDateString('sv-SE'));

  // Bring the open page into view, without moving the rest of the screen
  useEffect(() => {
    const open = list.current?.querySelector<HTMLElement>('[aria-current]');
    if (list.current && open) list.current.scrollLeft = open.offsetLeft - 60;
  }, [pathname]);

  if (pages.length === 0) return null;
  return (
    <nav aria-label="Pages in this tab">
      <ul ref={list} className={styles.menu}>
        {pages.map((page) => (
          <li key={page.name}>
            <Link to={page.to} aria-current={isOpen(page, pathname) ? 'page' : undefined}>
              {page.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
