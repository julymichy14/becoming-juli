import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { RowLink } from '../../components/RowLink';
import { formatDay, fromDay } from '../../lib/dates';
import { MercyNote } from '../gate/MercyNote';
import { useBreaks } from '../breaks/useBreaks';
import { Agenda } from '../day/Agenda';
import { usePriorities } from '../day/useDay';
import { Changes } from './Changes';
import { SessionForm } from './SessionForm';
import { SessionRunning } from './SessionRunning';
import { UsageChart } from './UsageChart';
import { useWallet } from './useWallet';
import styles from './WalletPage.module.css';

export function WalletPage() {
  const wallet = useWallet();
  const breaks = useBreaks();
  const open = (usePriorities(wallet.data?.day).data ?? []).filter((priority) => !priority.done_at);

  if (!wallet.data) {
    return (
      <Page name="Wallet" heading="Minutes you earn, then choose to spend">
        <QueryNotice query={wallet} />
      </Page>
    );
  }

  const { day, held, held_by, balance, spent_today, daily_limit, session, entries, creations } = wallet.data;
  // Every session begins with one "spent" line, so the newest one belongs to the session that is going.
  const planned = -(entries.find((entry) => entry.kind === 'spent')?.minutes ?? 0);
  const heading = !session
    ? 'Minutes you earn, then choose to spend'
    : session.isCreator
      ? session.purpose
      : 'Time you set aside';

  return (
    <Page
      name="Wallet"
      heading={heading}
      note={session ? undefined : 'your time vouchers'}
      lead={
        <>
          {session && (
            <SessionRunning session={session} planned={planned} offline={wallet.isError || wallet.isPaused} />
          )}
          <dl className={styles.voucher}>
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
        </>
      }
      flower={session ? undefined : 'lavender'}
    >
      <MercyNote />
      {held !== null && (
        <RowLink
          to={held_by ? '/today' : '/color'}
          title={held_by ? `${held_by} first` : 'Color the day first'}
          detail={`Your ${held} min are safe. They come back as soon as ${held_by ? 'it is done' : 'the day has its color'}.`}
        />
      )}
      {held === null && !session && breaks.data?.now?.kind === 'vacation' && (
        <p className={styles.note}>You are on vacation, so every app opens without a session.</p>
      )}
      {held === null && !session && <Agenda title="Before you start" priorities={open} />}
      {held === null && !session && <SessionForm wallet={wallet.data} />}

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

      <UsageChart />
      <Changes entries={entries} today={day} />
    </Page>
  );
}
