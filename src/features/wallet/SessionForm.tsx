import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { RowLink } from '../../components/RowLink';
import { appNames } from '../../lib/apps';
import formStyles from '../habits/HabitForm.module.css';
import { describeChangeError } from '../habits/useChange';
import { useStartSession, type WalletData } from './useWallet';
import styles from './WalletPage.module.css';

export function SessionForm({ wallet }: { wallet: WalletData }) {
  const start = useStartSession();
  // Kept until it is used up, so tapping again after a lost reply cannot spend twice.
  const [id, setId] = useState(() => crypto.randomUUID());
  const [creating, setCreating] = useState(false);
  const [typed, setTyped] = useState<string>(); // until you choose, 15 or what is left
  const [error, setError] = useState('');

  const { balance, spent_today, daily_limit, required_left } = wallet;
  const available = Math.min(balance, daily_limit - spent_today);

  const minutes = typed ?? String(Math.min(available, 15));
  const vouchers = [...new Set([5, 10, 15, 30, available])].filter((value) => value <= available).slice(-4);

  if (required_left > 0) {
    return (
      <RowLink
        to="/today"
        title="Today’s habits"
        detail={`Finish the required ones first, then you can set minutes aside. ${required_left} to go.`}
      />
    );
  }
  if (balance <= 0) {
    return <RowLink to="/today" title="Today’s habits" detail="Finish one to add its minutes here." />;
  }
  if (available <= 0) {
    return (
      <RowLink
        to="/settings"
        title="You reached today’s limit"
        detail="Your minutes stay in the wallet. You can change the limit in Settings."
      />
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (start.isPending) return;
    const form = new FormData(event.currentTarget);
    const purpose = String(form.get('purpose') ?? '').trim();
    const apps = form.getAll('app').map(String);

    if (creating && !purpose) return setError('Write what you want to make.');
    if (apps.length === 0) return setError('Choose at least one app.');
    setError('');
    try {
      await start.mutateAsync({
        p_id: id,
        p_kind: creating ? 'creator' : 'leisure',
        p_minutes: Number(form.get('minutes')),
        p_purpose: purpose,
        p_apps: apps,
      });
    } catch (e) {
      if (e instanceof Error && e.message === 'session_over') setId(crypto.randomUUID());
      setError(describeChangeError(e));
    }
  }

  return (
    <form className={formStyles.form} onSubmit={submit}>
      <div className={formStyles.group}>
        <p id="tear" className={styles.title}>
          Tear off a voucher
        </p>
        <div role="group" aria-labelledby="tear" className={styles.tear}>
          {vouchers.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={Number(minutes) === value}
              onClick={() => setTyped(String(value))}
            >
              <b>{value}</b> min
            </button>
          ))}
        </div>
      </div>
      <Field
        label="Minutes"
        hint={`Or type your own, up to ${available} right now.`}
        name="minutes"
        type="number"
        inputMode="numeric"
        min={1}
        max={available}
        required
        value={minutes}
        onChange={(event) => setTyped(event.target.value)}
      />

      <fieldset className={formStyles.group}>
        <legend>Set minutes aside for</legend>
        <div className={styles.chips}>
          <label className={styles.chip}>
            <input type="radio" name="kind" checked={!creating} onChange={() => setCreating(false)} />
            Social media
          </label>
          <label className={styles.chip}>
            <input type="radio" name="kind" checked={creating} onChange={() => setCreating(true)} />
            Creating something
          </label>
        </div>
        {creating && (
          <p className={styles.promise}>
            The app cannot tell creating from scrolling, so this is a promise to yourself.
          </p>
        )}
      </fieldset>

      {creating && <Field label="What you want to make" name="purpose" maxLength={200} required autoComplete="off" />}
      <fieldset className={formStyles.group}>
        <legend>{creating ? 'Apps you need for it' : 'Apps to open'}</legend>
        <div className={styles.chips}>
          {[...appNames].map(([app, name]) => (
            <label key={app} className={styles.chip}>
              <input type="checkbox" name="app" value={app} />
              {name}
            </label>
          ))}
        </div>
        <p className={styles.promise}>Apps you leave out keep following their own rule.</p>
      </fieldset>

      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
      <Button type="submit">{start.isPending ? 'Starting' : 'Start'}</Button>
    </form>
  );
}
