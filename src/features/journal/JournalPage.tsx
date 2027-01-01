import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import buttonStyles from '../../components/Button.module.css';
import { EmptyState } from '../../components/EmptyState';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import { formatDay, fromDay } from '../../lib/dates';
import styles from './JournalPage.module.css';
import { useEntries } from './useJournal';
import { useCloseJournal, useLock } from './useJournalKey';

export function JournalPage() {
  const [count, setCount] = useState(30);
  const journal = useEntries(count);
  const hasKey = useLock().data === 'open';
  const close = useCloseJournal();

  return (
    <Page name="Journal" heading="A quiet place to write" note="only if you want to" flower="rosemary">
      <div className={styles.write}>
        <Link to="/journal/new" className={buttonStyles.main}>
          Write something
        </Link>
        <p className={styles.reward}>In German, an entry of today can earn minutes.</p>
      </div>
      {!journal.data ? (
        <QueryNotice query={journal} />
      ) : journal.data.entries.length === 0 ? (
        <EmptyState plant="lavender">
          <p>The journal is always optional, and it never costs minutes.</p>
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
      <div className={styles.key}>
        {hasKey && (
          <Button variant="quiet" disabled={close.isPending} onClick={() => close.mutate()}>
            Lock my journal
          </Button>
        )}
        {close.isError && <p role="alert">It is not locked yet. Check your connection and try again.</p>}
        <RowLink
          to="/journal/key"
          title={hasKey ? 'Your key' : 'Add a key'}
          detail={hasKey ? 'Change it, or take it off.' : 'Like a diary: only the key opens it.'}
        />
      </div>
      <p className={styles.privacy}>
        Only your account can open these. They are not end-to-end encrypted, so whoever runs the database could read
        them.
      </p>
    </Page>
  );
}
