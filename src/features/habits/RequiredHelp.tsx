import { useState, type ReactNode } from 'react';
import { Icon } from '../../components/Icon';
import styles from './HabitForm.module.css';

/** An info button beside the "Required" box. It explains how that differs from holding things back. */
export function RequiredHelp({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className={styles.withInfo}>
        {children}
        <button
          type="button" // not a submit button
          className={styles.info}
          aria-label="What is the difference between required and holding back?"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Icon name="info" />
        </button>
      </div>
      {open && (
        <div className={styles.help}>
          <p>
            <strong>Required</strong> is about your minutes. You can start a session only after this habit is done.
          </p>
          <p>
            <strong>Hold things back</strong> is about what you choose: certain apps, other habits or all your minutes.
            They wait from the time of day you set.
          </p>
          <p>
            <strong>Both together:</strong> before that time, nothing waits. From then on, both count.
          </p>
          <p>
            <strong>Example:</strong> Walk is required and has no time, so your minutes wait from the morning until you
            have walked. Evening Debrief is required and holds Instagram from 21:30. At noon it asks for nothing. At
            21:30 Instagram and new sessions wait until you have looked back on your day.
          </p>
        </div>
      )}
    </>
  );
}
