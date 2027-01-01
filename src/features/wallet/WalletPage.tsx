import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { formatDay, fromDay } from '../../lib/dates';
import { useBreaks } from '../breaks/useBreaks';
import { SessionForm } from './SessionForm';
import { SessionRunning } from './SessionRunning';
import { useWallet, type Entry } from './useWallet';
import styles from './WalletPage.module.css';

export function WalletPage() {
  const wallet = useWallet();
  const breaks = useBreaks();

  if (!wallet.data) {
    return (
      <Page name="Wallet" heading="Minutes you earn, then choose to spend">
        <QueryNotice query={wallet} />
      </Page>
    );
  }

  const { balance, spent_today, daily_limit, session, entries, creations } = wallet.data;
  const heading = !session
    ? 'Minutes you earn, then choose to spend'
    : session.isCreator
      ? session.purpose
      : 'Time you set aside';

  return (
    <Page name="Wallet" heading={heading}>
      {session && <SessionRunning session={session} offline={wallet.isError || wallet.isPaused} />}

      <dl className={styles.totals}>
        <div>
          <dt>In your wallet</dt>
          <dd>{balance} min</dd>
        </div>
        <div>
          <dt>Set aside today</dt>
          <dd>
            {spent_today} of {daily_limit} min
          </dd>
        </div>
      </dl>

      {!session && breaks.data?.now?.kind === 'vacation' && (
        <p className={styles.note}>You are on vacation, so every app opens without a session.</p>
      )}
      {!session && <SessionForm wallet={wallet.data} />}

      {creations.length > 0 && (
        <section className={styles.section}>
          <h2>Time for creating</h2>
          <ul className={styles.list}>
            {creations.map((creation) => (
              <li key={creation.id}>
                <span>
                  {creation.purpose}
                  <small>{formatDay(fromDay(creation.day))}</small>
                </span>
                <span className={styles.minutes}>{creation.used_minutes} min</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {entries.length > 0 && (
        <section className={styles.section}>
          <h2>Latest changes</h2>
          <ul className={styles.list}>
            {entries.map((entry) => (
              <li key={entry.id}>
                <span>
                  {describe(entry)}
                  <small>{formatDay(fromDay(entry.day))}</small>
                </span>
                <span className={styles.minutes}>
                  {entry.minutes > 0 ? '+' : '−'}
                  {Math.abs(entry.minutes)} min
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}

function describe({ kind, label }: Entry) {
  switch (kind) {
    case 'reversed':
      return `${label}, undone`;
    case 'spent':
      return label || 'Social media';
    case 'refunded':
      return `${label || 'Social media'}, ended early`;
    case 'expired':
      return 'More than carries over';
    default:
      return label;
  }
}
