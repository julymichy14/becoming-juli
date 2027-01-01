import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import buttonStyles from '../../components/Button.module.css';
import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { formatDay, fromDay } from '../../lib/dates';
import styles from './JournalPage.module.css';
import { useEntries } from './useJournal';

export function JournalPage() {
  const [count, setCount] = useState(30);
  const journal = useEntries(count);

  return (
    <Page name="Journal" heading="A quiet place to write" note="only if you want to" flower="rosemary">
      <div className={styles.write}>
        <Link to="/journal/new" className={buttonStyles.main}>
          Write something
        </Link>
      </div>
      {!journal.data ? (
        <QueryNotice query={journal} />
      ) : journal.data.entries.length === 0 ? (
        <EmptyState plant="lavender">
          <p>The journal is always optional and never earns or costs minutes.</p>
        </EmptyState>
      ) : (
        <ul className={styles.list}>
          {journal.data.entries.map((entry) => (
            <li key={entry.id}>
              <Link to={`/journal/${entry.id}`}>
                <span className={styles.day}>{formatDay(fromDay(entry.day))}</span>
                <span className={styles.words}>{entry.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {journal.data?.hasOlder && (
        <Button variant="quiet" disabled={journal.isPlaceholderData} onClick={() => setCount(count + 30)}>
          Show older entries
        </Button>
      )}
      <p className={styles.privacy}>
        Only your account can open these. They are not end-to-end encrypted, so whoever runs the database could read
        them.
      </p>
    </Page>
  );
}
