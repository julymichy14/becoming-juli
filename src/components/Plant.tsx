import { useState } from 'react';
import { drawPlant, type PlantKind, type Stage } from '../lib/flora';
import styles from './Plant.module.css';

type Props = { kind: PlantKind; stage: Stage; className?: string };

/** One plant as a picture. Decorative, so screen readers skip it. Say the status in text as well. */
export function Plant({ kind, stage, className }: Props) {
  const small = stage === 'seed' || stage === 'sprout';
  return (
    <svg
      // Seeds and sprouts are tiny, so look at them from closer by.
      viewBox={small ? '-23 -78 46 84' : '-46 -162 92 168'}
      className={`${styles.plant} ${className ?? ''}`}
      fill="none"
      aria-hidden="true"
    >
      <PlantDrawing kind={kind} stage={stage} />
    </svg>
  );
}

/** Only the drawing, with its roots at 0,0, for use inside a larger picture such as the garden. */
export function PlantDrawing({ kind, stage }: Omit<Props, 'className'>) {
  // Animate only when the plant grows while you watch, not every time a page opens.
  const [firstStage] = useState(stage);
  return (
    <g
      data-sway="0" // see breeze.ts
      key={stage} // a new stage is a new drawing, which starts the animation
      className={stage === firstStage ? undefined : styles.grow}
      // Safe: this text comes only from flora.ts, never from anything a person typed.
      dangerouslySetInnerHTML={{ __html: drawPlant(kind, stage) }}
    />
  );
}
