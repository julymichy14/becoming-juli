import { useState } from 'react';
import formStyles from '../habits/HabitForm.module.css';
import styles from '../settings/SettingsPage.module.css';
import { isStill, setStill } from './stillness';

/** The switch for everything that moves by itself. */
export function GardenSection() {
  const [moves, setMoves] = useState(!isStill());
  return (
    <section className={styles.section}>
      <h2>A living garden</h2>
      <label className={formStyles.option}>
        <input
          type="checkbox"
          checked={moves}
          onChange={({ target }) => {
            setStill(!target.checked);
            setMoves(target.checked);
          }}
        />
        <span>
          Let the garden move
          <small>
            Small animals visit Today, and on a computer the flowers bend when your cursor passes. On this device.
          </small>
        </span>
      </label>
    </section>
  );
}
