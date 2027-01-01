import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { RowLink } from '../../components/RowLink';
import { appNames } from '../../lib/apps';
import formStyles from '../habits/HabitForm.module.css';
import { describeChangeError } from '../habits/useChange';
import { useStartSession, type WalletData } from './useWallet';

export function SessionForm({ wallet }: { wallet: WalletData }) {
  const start = useStartSession();
  // Kept until it is used up, so tapping again after a lost reply cannot spend twice.
  const [id, setId] = useState(() => crypto.randomUUID());
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const { balance, spent_today, daily_limit, required_left } = wallet;
  const available = Math.min(balance, daily_limit - spent_today);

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
    if (creating && apps.length === 0) return setError('Choose at least one app.');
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
      <fieldset className={formStyles.group}>
        <legend>Set minutes aside for</legend>
        <label className={formStyles.option}>
          <input type="radio" name="kind" checked={!creating} onChange={() => setCreating(false)} />
          <span>Social media</span>
        </label>
        <label className={formStyles.option}>
          <input
            type="radio"
            name="kind"
            checked={creating}
            disabled={required_left > 0 && !creating}
            onChange={() => setCreating(true)}
          />
          <span>
            Creating something
            <small>
              {required_left > 0
                ? `Opens when today’s required habits are done. ${required_left} to go.`
                : 'Say what you want to make. The app cannot tell creating from scrolling, so this is a promise to yourself.'}
            </small>
          </span>
        </label>
      </fieldset>

      {creating && (
        <>
          <Field label="What you want to make" name="purpose" maxLength={200} required autoComplete="off" />
          <fieldset className={formStyles.group}>
            <legend>Apps you need for it</legend>
            {[...appNames].map(([app, name]) => (
              <label key={app} className={formStyles.option}>
                <input type="checkbox" name="app" value={app} />
                <span>{name}</span>
              </label>
            ))}
          </fieldset>
        </>
      )}

      <Field
        label="Minutes"
        hint={`Up to ${available} right now.`}
        name="minutes"
        type="number"
        inputMode="numeric"
        min={1}
        max={available}
        required
        defaultValue={Math.min(available, 15)}
      />
      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
      <Button type="submit">{start.isPending ? 'Starting' : 'Start'}</Button>
    </form>
  );
}
