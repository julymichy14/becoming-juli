import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './RowLink.module.css';

/** A full-width row that opens another page. */
export function RowLink({ to, title, detail }: { to: string; title: string; detail: ReactNode }) {
  return (
    <Link to={to} className={styles.row}>
      <span className={styles.title}>{title}</span>
      <span className={styles.detail}>{detail}</span>
    </Link>
  );
}
