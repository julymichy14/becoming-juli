import { formatTimeLeft } from './time';
import { useMsLeft, type FocusTimer } from './useFocusTimer';

/** "12:34 left". On its own, so only these few words are redrawn as time passes. */
export function TimeLeft({ timer }: { timer: FocusTimer }) {
  const msLeft = useMsLeft(timer);
  return (
    <span role="timer">
      {formatTimeLeft(msLeft)} left{!timer.endsAt && ', paused'}
    </span>
  );
}
