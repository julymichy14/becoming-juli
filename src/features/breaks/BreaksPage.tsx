import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { formatDay, fromDay } from '../../lib/dates';
import formStyles from '../habits/HabitForm.module.css';
import { describeChangeError } from '../habits/useChange';
import styles from './BreaksPage.module.css';
import { describeBreak, useBreaks, useEndBreak, useTakeBreak, type Break } from './useBreaks';

export function BreaksPage() {
  const breaks = useBreaks();
  return (
    <Page name="Breaks" heading="Rest is part of it" note="gardens rest too" flower="poppy">
      {breaks.data ? (
        <>
          {breaks.data.now && <BreakRow plan={breaks.data.now} going />}
          {breaks.data.planned.map((plan) => (
            <BreakRow key={plan.id} plan={plan} />
          ))}
          <BreakForm day={breaks.data.day} />
        </>
      ) : (
        <QueryNotice query={breaks} />
      )}
    </Page>
  );
}

function BreakRow({ plan, going = false }: { plan: Break; going?: boolean }) {
  const end = useEndBreak();
  return (
    <section className={styles.plan}>
      <h2>{describeBreak(plan)}</h2>
      {!going && plan.kind === 'vacation' && <p>From {formatDay(fromDay(plan.starts_on))}.</p>}
      <Button variant="quiet" disabled={end.isPending} onClick={() => end.mutate(plan.id)}>
        {going ? 'End it now' : 'Remove'}
      </Button>
      {end.isError && <p role="alert">{describeChangeError(end.error)}</p>}
    </section>
  );
}

function BreakForm({ day }: { day: string }) {
  const take = useTakeBreak();
  const [id, setId] = useState(() => crypto.randomUUID()); // kept for a retry, so it cannot be planned twice
  const [away, setAway] = useState(false);
  const [first, setFirst] = useState<string>(); // until you choose, it is today, also after midnight
  const [last, setLast] = useState<string>();
  const [error, setError] = useState('');
  const starts = first ?? day;
  const ends = away ? (last ?? starts) : starts;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (take.isPending) return;
    setError('');
    try {
      await take.mutateAsync({ p_id: id, p_kind: away ? 'vacation' : 'rest', p_starts_on: starts, p_ends_on: ends });
      setId(crypto.randomUUID());
      setFirst(undefined);
      setLast(undefined);
    } catch (e) {
      setError(describeChangeError(e));
    }
  }

  return (
    <form className={formStyles.form} onSubmit={submit} onChange={() => setId(crypto.randomUUID())}>
      <fieldset className={formStyles.group}>
        <legend>Plan a break</legend>
        <label className={formStyles.option}>
          <input type="radio" name="kind" checked={!away} onChange={() => setAway(false)} />
          <span>
            Rest day
            <small>No habit is required. Your apps still need a session.</small>
          </span>
        </label>
        <label className={formStyles.option}>
          <input type="radio" name="kind" checked={away} onChange={() => setAway(true)} />
          <span>
            Vacation
            <small>No habit is required, and every app opens.</small>
          </span>
        </label>
      </fieldset>
      <Field
        label={away ? 'First day' : 'Day'}
        type="date"
        required
        min={day}
        value={starts}
        onChange={(event) => setFirst(event.target.value)}
      />
      {away && (
        <Field
          label="Last day"
          type="date"
          required
          min={starts}
          value={ends}
          onChange={(event) => setLast(event.target.value)}
        />
      )}
      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
      <div className={formStyles.actions}>
        <Button type="submit">{take.isPending ? 'Saving' : away ? 'Plan this vacation' : 'Take this rest day'}</Button>
        <p>
          Habits stay on Today if you feel like doing them, and still earn minutes. These days never count as missed.
        </p>
      </div>
    </form>
  );
}
