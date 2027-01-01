import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import styles from './SettingsPage.module.css';
import { useProfile, useSaveLimits } from './useProfile';

export function WalletSection() {
  const profile = useProfile();
  const update = useSaveLimits();
  // Only what you typed. Everything else shows the newest saved value.
  const [limit, setLimit] = useState<string>();
  const [cap, setCap] = useState<string>();
  const [saved, setSaved] = useState(false);
  if (!profile.data) return null; // the section above already says why

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (update.isPending) return;
    setSaved(false);
    update.mutate(
      {
        p_daily_limit: limit === undefined ? undefined : Number(limit),
        p_rollover_cap: cap === undefined ? undefined : Number(cap),
      },
      {
        onSuccess: () => {
          setLimit(undefined);
          setCap(undefined);
          setSaved(true);
        },
      },
    );
  }

  return (
    <section className={styles.section}>
      <h2>Your wallet</h2>
      <form className={styles.form} onSubmit={submit} onChange={() => setSaved(false)}>
        <Field
          label="Most minutes in a day"
          type="number"
          inputMode="numeric"
          min={0}
          max={1440}
          required
          value={limit ?? profile.data.daily_limit_minutes}
          onChange={(event) => setLimit(event.target.value)}
        />
        <Field
          label="Most minutes that carry over"
          hint="When a new day begins, anything above this goes."
          type="number"
          inputMode="numeric"
          min={0}
          max={1440}
          required
          value={cap ?? profile.data.rollover_cap_minutes}
          onChange={(event) => setCap(event.target.value)}
        />
        <Button type="submit">{update.isPending ? 'Saving' : 'Save limits'}</Button>
        {saved && <p role="status">Saved.</p>}
        {update.isError && <p role="alert">That was not saved. Check your connection and try again.</p>}
      </form>
    </section>
  );
}
