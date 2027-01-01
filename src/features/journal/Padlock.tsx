import styles from './JournalKey.module.css';

/** A small heart-shaped lock, like on a diary. Decorative. */
export function Padlock() {
  return (
    <svg className={styles.padlock} viewBox="0 0 120 130" aria-hidden="true">
      <path className={styles.shackle} d="M38 58V38a22 22 0 0 1 44 0v20" />
      <path
        className={styles.heart}
        d="M60 122C34 103 14 88 14 68c0-14 10-23 23-23 10 0 18 5 23 13 5-8 13-13 23-13 13 0 23 9 23 23 0 20-20 35-46 54Z"
      />
      <path className={styles.hole} d="M60 72a7 7 0 0 1 4 12.700l3 13.300H53l3-13.300A7 7 0 0 1 60 72Z" />
    </svg>
  );
}
