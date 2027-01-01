import styles from './MercyNote.module.css';
import { useMercy } from './useMercy';

export function MercyNote() {
  if (!useMercy().data) return null;
  return (
    <section className={styles.mercy}>
      <h2>Mercy hour</h2>
      <p>
        Every app is open until midnight, without using your minutes. At midnight a reminder takes you out, and they
        wait for your habits again.
      </p>
    </section>
  );
}
