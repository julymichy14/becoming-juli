import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import formStyles from '../habits/HabitForm.module.css';
import styles from './SettingsPage.module.css';
import { useProfile, useSaveAboutYou } from './useProfile';

/** The name Today greets you with, and whether it shows a verse. Both are optional. */
export function AboutYouSection() {
  const profile = useProfile();
  const save = useSaveAboutYou();
  // Only what you changed. Everything else shows the newest saved value.
  const [name, setName] = useState<string>();
  const [verse, setVerse] = useState<boolean>();
  const [saved, setSaved] = useState(false);
  if (!profile.data) return null; // the timezone section already says why

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    setSaved(false);
    save.mutate(
      { display_name: name?.trim(), show_verse: verse },
      {
        onSuccess: () => {
          setName(undefined);
          setVerse(undefined);
          setSaved(true);
        },
      },
    );
  }

  return (
    <section className={styles.section}>
      <h2>Your Today page</h2>
      <form className={styles.form} onSubmit={submit} onChange={() => setSaved(false)}>
        <Field
          label="What should it call you? (optional)"
          maxLength={40}
          autoComplete="given-name"
          value={name ?? profile.data.display_name}
          onChange={(event) => setName(event.target.value)}
        />
        <label className={formStyles.option}>
          <input
            type="checkbox"
            checked={verse ?? profile.data.show_verse}
            onChange={(event) => setVerse(event.target.checked)}
          />
          <span>
            Show a Bible verse each day
            <small>
              Holy Bible, New International Version®, NIV® Copyright ©1973, 1978, 1984, 2011 by Biblica, Inc.® Used by
              permission. All rights reserved worldwide.
            </small>
          </span>
        </label>
        <Button type="submit">{save.isPending ? 'Saving' : 'Save'}</Button>
        {saved && <p role="status">Saved.</p>}
        {save.isError && <p role="alert">That was not saved. Check your connection and try again.</p>}
      </form>
    </section>
  );
}
