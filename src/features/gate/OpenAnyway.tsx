import { useState } from 'react';
import { Button } from '../../components/Button';
import { supabase } from '../../lib/supabase';
import styles from './GatePage.module.css';

/** The code in the link is the permission, so this also works where you are signed out. */
export function OpenAnyway({ name, code }: { name: string; code: string }) {
  const [state, setState] = useState<'ready' | 'asking' | 'open' | 'old' | 'failed'>('ready');

  async function open() {
    if (state === 'asking') return;
    setState('asking');
    const { data, error } = await supabase.rpc('open_anyway', { p_code: code });
    setState(error ? 'failed' : data ? 'open' : 'old');
  }

  if (state === 'open') {
    return (
      <p role="status" className={styles.text}>
        {name} is open for 5 minutes. You can go back to it now.
      </p>
    );
  }
  return (
    <>
      <Button variant="quiet" onClick={open}>
        {state === 'asking' ? 'Opening' : `Open ${name} for 5 minutes anyway`}
      </Button>
      {state === 'old' && (
        <p role="alert">This page was already used or is too old. Open {name} again to get a new one.</p>
      )}
      {state === 'failed' && <p role="alert">That did not work. Check your connection and try again.</p>}
    </>
  );
}
