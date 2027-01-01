import { useState } from 'react';
import { Button } from '../../components/Button';
import styles from './ConnectPage.module.css';

/** Something to copy into Shortcuts. The text can also be selected, if copying is not allowed. */
export function CopyValue({ label, value }: { label: string; value: string }) {
  const [result, setResult] = useState('');
  return (
    <div className={styles.copy}>
      <span>
        {label}
        <code>{value}</code>
      </span>
      <Button
        variant="quiet"
        aria-label={`Copy ${label}`}
        onClick={() =>
          navigator.clipboard.writeText(value).then(
            () => setResult('Copied'),
            () => setResult('Select the text to copy it'),
          )
        }
      >
        Copy
      </Button>
      <small role="status">{result}</small>
    </div>
  );
}
