import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import buttonStyles from '../../components/Button.module.css';
import { supabase } from '../../lib/supabase';
import styles from './SettingsPage.module.css';

/** Two steps, because an iPhone only saves a file right after a tap, and collecting it takes a moment. */
export function DownloadSection() {
  const [state, setState] = useState<'ready' | 'collecting' | 'failed' | 'closed'>('ready');
  const [file, setFile] = useState<{ url: string; name: string }>();

  // The browser keeps the file in memory until it is told to forget it.
  useEffect(() => () => URL.revokeObjectURL(file?.url ?? ''), [file]);

  async function collect() {
    if (state === 'collecting') return;
    setState('collecting');
    const { data: day, error: dayError } = await supabase.rpc('ensure_today'); // so the last days are in it too
    const { data, error } = await supabase.rpc('export_my_data');
    if (dayError || error) return setState('failed');
    // A closed journal is left out of the copy. Say so, instead of saving a file that misses it.
    if ((data as { journal: unknown }).journal === null) return setState('closed');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    setFile({ url: URL.createObjectURL(blob), name: `becoming-juli-${day}.json` });
    setState('ready');
  }

  return (
    <section className={styles.section}>
      <h2>Your data</h2>
      <p>
        One file with your habits, their history, wallet, breaks, colors and journal. The free database has no backups you can
        reach, so save a copy now and then. It holds your private writing, so keep it somewhere safe.
      </p>
      <div className={styles.form}>
        {file ? (
          <a href={file.url} download={file.name} className={buttonStyles.main}>
            Save the file
          </a>
        ) : (
          <Button variant="quiet" onClick={collect}>
            {state === 'collecting' ? 'Collecting your data' : 'Download my data'}
          </Button>
        )}
      </div>
      {state === 'closed' && (
        <p role="alert">
          Your journal is closed, so the copy would miss it. <Link to="/journal">Open it with your key</Link>, then come
          back here.
        </p>
      )}
      {state === 'failed' && <p role="alert">Your data could not be collected. Check your connection and try again.</p>}
    </section>
  );
}
