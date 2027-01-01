import type { ReactNode } from 'react';
import type { PlantKind } from '../lib/flora';
import styles from './EmptyState.module.css';
import { Plant } from './Plant';

/** A young plant and a sentence about what will be here. */
export function EmptyState({ plant, children }: { plant: PlantKind; children: ReactNode }) {
  return (
    <div className={styles.empty}>
      <Plant kind={plant} stage="bud" className={styles.plant} />
      <div className={styles.text}>{children}</div>
    </div>
  );
}
