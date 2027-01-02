import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { Page } from '../../components/Page';
import { QueryNotice } from '../../components/QueryNotice';
import { describeChangeError } from '../habits/useChange';
import styles from './ChurchPage.module.css';
import { useChurch, useStartChurch, useUndoChurch } from './useChurch';

export function ChurchPage() {
  const church = useChurch();
  const start = useStartChurch();
  const undo = useUndoChurch();
  const error = start.error ?? undo.error;

  return (
    <Page name="Church time" heading="Be here for a while" note="your phone can wait" flower="lavender">
      {!church.data ? (
        <QueryNotice query={church} />
      ) : (
        <div className={styles.church}>
          {church.data.until ? (
            <>
              <p role="status" className={styles.now}>
                Your apps wait until 18:00.
              </p>
              <p>You can put your phone away now. Everything opens again by your usual rules.</p>
              {church.data.undo_until && Date.parse(church.data.undo_until) > church.dataUpdatedAt && (
                <>
                  <Button variant="quiet" disabled={undo.isPending} onClick={() => undo.mutate(undefined)}>
                    Undo, I tapped by mistake
                  </Button>
                  <p>Possible for 5 minutes. After that it stays until 18:00.</p>
                </>
              )}
            </>
          ) : church.data.late ? (
            <p role="status">It is past 18:00, so church time is over for today. You can start it again tomorrow.</p>
          ) : (
            <>
              <p>Instagram, TikTok, Pinterest, YouTube, Snapchat and WhatsApp wait until 18:00 today.</p>
              <Button disabled={start.isPending} onClick={() => start.mutate(undefined)}>
                {start.isPending ? 'Starting' : 'Start church time'}
              </Button>
              <p>A running session ends, and its whole minutes go back to your wallet.</p>
            </>
          )}
          {error && <p role="alert">{describeChangeError(error)}</p>}
          <h2>If something is urgent</h2>
          <p>
            Open WhatsApp, and the pause page lets you in for 5 minutes. Then it waits again, and the next 5 minutes are
            possible 10 minutes later. Phone calls always work.
          </p>
          <p>
            It works with the apps <Link to="/connect">your iPhone is connected to</Link>.
          </p>
        </div>
      )}
    </Page>
  );
}
