import { useState } from 'react';
import { Button } from '../../components/Button';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import { appNames } from '../../lib/apps';
import { describeChangeError } from '../habits/useChange';
import formStyles from '../habits/HabitForm.module.css';
import styles from './AppsPage.module.css';
import { modes, useGate, useSaveRule, type GateData, type Mode } from './useGate';

export function AppsPage() {
  const gate = useGate();
  return (
    <Page name="Your apps" heading="What comes before each app" flower="tulip">
      {gate.data ? (
        <>
          {[...appNames].map(([app, name]) => (
            <AppRule key={app} app={app} name={name} gate={gate.data} />
          ))}
          <RowLink
            to="/connect"
            title="Connect your iPhone"
            detail={
              gate.data.devices.length > 0
                ? 'Connected. See or remove the connection.'
                : 'Nothing is asked until you do.'
            }
          />
        </>
      ) : (
        <QueryNotice query={gate} />
      )}
    </Page>
  );
}

function AppRule({ app, name, gate }: { app: string; name: string; gate: GateData }) {
  const saved = gate.rule(app);
  const save = useSaveRule();
  // Only what you changed here. Without a change, the newest saved rule shows.
  const [draft, setDraft] = useState<{ mode: Mode; habitIds: string[] }>();
  const [error, setError] = useState('');
  const { mode, habitIds } = draft ?? saved;
  // Paused and archived habits hold nothing back, so offer them only if they were already chosen.
  const habits = gate.habits.filter(({ id, status }) => status === 'active' || saved.habitIds.includes(id));

  async function handleSave() {
    if (save.isPending) return;
    if (mode === 'specific_habits' && habitIds.length === 0) return setError('Choose at least one habit.');
    setError('');
    try {
      await save.mutateAsync({ p_app: app, p_mode: mode, p_habit_ids: mode === 'specific_habits' ? habitIds : [] });
      setDraft(undefined);
    } catch (e) {
      setError(describeChangeError(e));
    }
  }

  return (
    <section className={styles.app} aria-label={name}>
      <h2>{name}</h2>
      <label className={styles.rule}>
        <span>{name} opens after</span>
        <select value={mode} onChange={(event) => setDraft({ mode: event.target.value as Mode, habitIds })}>
          {modes.map((choice) => (
            <option key={choice.mode} value={choice.mode}>
              {choice.label}
            </option>
          ))}
        </select>
      </label>

      {mode === 'specific_habits' && (
        <fieldset className={formStyles.group}>
          <legend>Which habits?</legend>
          {habits.length === 0 && <p>You have no habits yet. Add one first.</p>}
          {habits.map((habit) => (
            <label key={habit.id} className={formStyles.option}>
              <input
                type="checkbox"
                checked={habitIds.includes(habit.id)}
                onChange={(event) =>
                  setDraft({
                    mode,
                    habitIds: event.target.checked ? [...habitIds, habit.id] : habitIds.filter((id) => id !== habit.id),
                  })
                }
              />
              <span>
                {habit.name}
                {habit.status !== 'active' && <small>Not active, so it holds nothing back.</small>}
              </span>
            </label>
          ))}
          <p>On a day without any of them, {name} simply opens.</p>
        </fieldset>
      )}
      {app === 'whatsapp' && mode !== 'free' && (
        <p>For urgent messages, the pause page can open it for 5 minutes anyway.</p>
      )}
      {error && (
        <p role="alert" className={formStyles.error}>
          {error}
        </p>
      )}
      {draft && (
        <div className={styles.actions}>
          <Button onClick={handleSave}>{save.isPending ? 'Saving' : `Save for ${name}`}</Button>
          <Button
            variant="quiet"
            onClick={() => {
              setDraft(undefined);
              setError('');
            }}
          >
            Cancel
          </Button>
        </div>
      )}
    </section>
  );
}
