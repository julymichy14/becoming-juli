import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router';
import buttonStyles from '../../components/Button.module.css';
import { appNames } from '../../lib/apps';
import styles from './GatePage.module.css';
import { usePriorityCount } from '../day/useDay';
import { OpenAnyway } from './OpenAnyway';
import { PausePicture } from './PausePicture';
import { useOpenHabits } from './useOpenHabits';

/**
 * Where the iPhone shortcut sends you. It may open in Safari, where you are not
 * signed in, so it must work without an account. The only personal thing it shows is which habits are still
 * open, and only with a fresh code from the database. Signed in, it also shows how many priorities are open,
 * but never their words.
 */
export function GatePage() {
  const [params] = useSearchParams();
  // The link only chooses between texts written here, so a crafted link cannot put its own words on the page.
  const app = appNames.get(params.get('app') ?? '');
  const name = app ?? 'That app';
  const pass = params.get('pass') ?? '';
  const church = params.get('needs') === 'church';
  const again = church && app ? /^\d\d:\d\d$/.exec(params.get('again') ?? '')?.[0] : undefined;
  const { heading, text, to, action } = describe(name, params, Boolean(app));

  const count = usePriorityCount().data;
  const openHabits = useOpenHabits(params.get('why') ?? '').data ?? [];

  useEffect(() => {
    document.title = 'A pause · Becoming You';
  }, []);

  return (
    <main className={styles.gate}>
      <PausePicture />
      <div>
        <h1>{heading}</h1>
        <p className={styles.text}>{text}</p>
        {openHabits.length > 0 && (
          <div className={styles.open}>
            <h2>Still open</h2>
            <ul>
              {openHabits.map((habit, i) => (
                <li key={i}>{habit}</li>
              ))}
            </ul>
          </div>
        )}
        {again && (
          <p className={styles.agenda}>
            From {again} you can open {app} for 5 minutes again, if something is urgent. Phone calls always work.
          </p>
        )}
        {!church && count && count.total > 0 && (
          <p className={styles.agenda}>
            {count.open === 0 ? (
              'Everything you planned for today is done.'
            ) : (
              <>
                {count.open} of {count.total} priorities still open. Have you made progress?{' '}
              </>
            )}{' '}
            <Link to="/day">See my agenda</Link>
          </p>
        )}
      </div>
      <div className={styles.actions}>
        <Link to={to} className={buttonStyles.main}>
          {action}
        </Link>
        {app && /^[0-9a-f]{64}$/.test(pass) && <OpenAnyway key={pass} name={app} code={pass} />}
        <p className={styles.note}>This is a pause you chose, not a lock. You can turn it off in Shortcuts.</p>
      </div>
    </main>
  );
}

function describe(name: string, params: URLSearchParams, known: boolean) {
  const today = { to: '/today', action: 'See today' };
  if (params.get('session') === 'over') {
    return {
      heading: 'Your minutes are up',
      text: 'The time you set aside has ended. What would you like next?',
      ...today,
    };
  }
  if (params.get('mercy') === 'over') {
    return {
      heading: 'The mercy hour is over',
      text: 'It is midnight, and a new day begins. Your apps wait for your habits again. Sleep well.',
      ...today,
    };
  }
  const heading = `${name} can wait a moment`;
  switch (params.get('needs')) {
    case 'habits':
      return { heading, text: 'Today’s required habits come first.', ...today };
    case 'habit':
      return { heading, text: `The habit you chose for ${name} comes first.`, ...today };
    case 'color':
      return {
        heading: known ? heading : 'Your day is waiting for its color', // at 21:00 no app was opened
        text: 'My Year in Color comes first. Choose a color and write a few words, then everything opens again.',
        to: '/color',
        action: 'Color the day',
      };
    case 'hold':
      return {
        heading: known ? heading : 'One habit comes first',
        text: 'What you chose to do first is not done yet.',
        ...today,
      };
    case 'church':
      return {
        heading,
        text: 'It is church time until 18:00. Be here for a while.',
        to: '/church',
        action: 'Church time',
      };
    case 'session':
      return {
        heading,
        text: 'Set some minutes aside first, then open it again.',
        to: '/wallet',
        action: 'Open the wallet',
      };
    case 'choice':
      return {
        heading,
        text: 'Your session is for other apps. To change that, end it and start a new one.',
        to: '/wallet',
        action: 'Open the wallet',
      };
    default:
      return { heading, text: 'You asked for a pause here, so you could choose what comes next.', ...today };
  }
}
