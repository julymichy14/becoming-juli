import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { appNames } from '../../lib/apps';
import { describeChangeError } from '../habits/useChange';
import styles from './ConnectPage.module.css';
import { CopyValue } from './CopyValue';
import { useConnect, useDisconnect, useGate, type GateData } from './useGate';

const address = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/gate_status`;
const publicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';
const when = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export function ConnectPage() {
  const gate = useGate();
  const connect = useConnect();
  const [error, setError] = useState('');
  const made = connect.data;

  return (
    <Page name="Connect your iPhone" heading="Connect your iPhone" flower="forget_me_not">
      <div className={styles.intro}>
        <p>
          A shortcut you build once asks Becoming Juli before an app opens. It is a pause you choose: you can turn it
          off in Shortcuts at any time, and it cannot close or measure another app.
        </p>
        <p>
          Choose <Link to="/apps">what comes before each app</Link> first. Then do the steps below on your iPhone.
        </p>
      </div>
      {gate.data ? (
        <Devices
          devices={gate.data.devices}
          onRemoved={(id) => {
            // Its token no longer works, so do not leave it on the page.
            if (id === made?.device_id) connect.reset();
          }}
        />
      ) : (
        <QueryNotice query={gate} />
      )}

      {made ? (
        <Guide token={made.token} />
      ) : (
        <div className={styles.start}>
          <Button
            onClick={async () => {
              if (connect.isPending) return;
              setError('');
              try {
                await connect.mutateAsync('iPhone');
              } catch (e) {
                setError(describeChangeError(e));
              }
            }}
          >
            {connect.isPending ? 'Making a token' : 'Start the setup'}
          </Button>
          <p>This makes a private token for your shortcut. It is shown once, so finish the first part in one go.</p>
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </Page>
  );
}

function Devices({ devices, onRemoved }: { devices: GateData['devices']; onRemoved: (id: string) => void }) {
  const disconnect = useDisconnect();
  if (devices.length === 0) return null;
  return (
    <section className={styles.section}>
      <h2>Connections</h2>
      <ul className={styles.devices}>
        {devices.map((device) => (
          <li key={device.id}>
            <span>
              {device.name}, added {when.format(new Date(device.created_at))}
              <small>
                {device.last_used_at ? `Last asked ${when.format(new Date(device.last_used_at))}` : 'Has not asked yet'}
              </small>
            </span>
            <Button
              variant="quiet"
              disabled={disconnect.isPending}
              onClick={() =>
                void disconnect.mutateAsync(device.id).then(
                  () => onRemoved(device.id),
                  () => undefined,
                )
              }
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      {disconnect.isError && <p role="alert">{describeChangeError(disconnect.error)}</p>}
    </section>
  );
}

function Guide({ token }: { token: string }) {
  return (
    <>
      <section className={styles.section}>
        <h2>1. The shortcut</h2>
        <p>In the Shortcuts app, make a new shortcut and name it Juli gate. Add these actions in this order.</p>
        <ol className={styles.steps}>
          <li>
            <strong>Get Contents of URL</strong>
            <CopyValue label="URL" value={address} />
            Open its details. Set Method to POST. Under Headers, add one named <code>apikey</code>:
            <CopyValue label="apikey" value={publicKey} />
            Set Request Body to JSON and add two Text fields. The first is <code>p_token</code>:
            <CopyValue label="p_token" value={token} />
            The second is <code>p_app</code>. As its value, choose the variable Shortcut Input.
          </li>
          <li>
            <strong>Get Dictionary Value</strong>
            Get the value for <code>answer</code> in Contents of URL.
          </li>
          <li>
            <strong>If</strong>
            If Dictionary Value is <code>redirect</code>. Inside it, add:
            <ul>
              <li>
                Get Dictionary Value: the value for <code>page</code> in Contents of URL
              </li>
              <li>Open URLs: that Dictionary Value</li>
            </ul>
          </li>
          <li>
            <strong>Otherwise</strong>
            In the other half of the If, add:
            <ul>
              <li>
                Get Dictionary Value: the value for <code>remind_at</code> in Contents of URL
              </li>
              <li>If that Dictionary Value has any value</li>
              <li>
                Inside it, Add New Reminder, with an alert at the time in that Dictionary Value, and this text:
                <CopyValue label="Reminder text" value="Juli: your minutes are up" />
              </li>
              <li>
                Below it, still inside, add Text: <code>reminded</code>
              </li>
              <li>
                Run Shortcut: Juli gate itself, with that Text as its input. This confirms the reminder, so you do not
                get a second message.
              </li>
            </ul>
          </li>
        </ol>
        <p className={styles.warning}>
          Never share this shortcut. Your token is inside it. If you did, remove the connection on this page and set it
          up again.
        </p>
      </section>

      <section className={styles.section}>
        <h2>2. One automation for each app</h2>
        <p>Make an automation for when the app is opened, and choose Run Immediately. Give it two actions:</p>
        <ol className={styles.steps}>
          <li>
            <strong>Text</strong>
            The app&rsquo;s short name:
            <ul>
              {[...appNames].map(([app, name]) => (
                <li key={app}>
                  {name}: <code>{app}</code>
                </li>
              ))}
            </ul>
          </li>
          <li>
            <strong>Run Shortcut</strong>
            Juli gate, with that Text as its input.
          </li>
        </ol>
      </section>

      <section className={styles.section}>
        <h2>3. When a session ends</h2>
        <p>
          Do not skip this one. Without it, an app you are already in stays open when your minutes are up. Make one more
          automation, for when you get a notification from Reminders. Leave its text filter empty, and choose Run
          Immediately. Give it two actions:
        </p>
        <ol className={styles.steps}>
          <li>
            <strong>Text</strong>
            <CopyValue label="Text" value="session" />
          </li>
          <li>
            <strong>Run Shortcut</strong>
            Juli gate, with that Text as its input.
          </li>
        </ol>
        <p>
          The pause page then opens by itself. Your other reminders do nothing, because it only opens when a session has
          just ended.
        </p>
      </section>

      <section className={styles.section}>
        <h2>4. Try it</h2>
        <p>
          Open one of your apps. Then come back here: the connection above should say when it last asked. If something
          does not work, the app simply opens, so you are never locked out.
        </p>
        <p>
          Then start a session of 1 minute, open one of its apps and stay there. Leave the reminder alone: the pause
          page should open within about two minutes.
        </p>
      </section>
    </>
  );
}
