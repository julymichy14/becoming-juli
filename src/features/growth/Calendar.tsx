import { formatDay, fromDay } from '../../lib/dates';
import { calendar, inWords, type BloomDay } from './blooms';
import styles from './Calendar.module.css';

type Props = {
  month: string;
  today: string;
  days: BloomDay[];
  breaks: { kind: string; starts_on: string; ends_on: string }[];
  chosen?: string;
  onChoose: (day: string) => void;
};

/** A month of small flowers. The number of blooms is in each button's name, and shown when you choose the day. */
export function Calendar({ month, today, days, breaks, chosen, onChoose }: Props) {
  return (
    <table className={styles.calendar}>
      <thead>
        <tr>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {calendar(month).map((week, i) => (
          <tr key={i}>
            {week.map((day, j) => {
              if (!day) return <td key={j} />;
              const count = days.find((bloom) => bloom.day === day)?.habits.length ?? 0;
              const pause = breaks.find((b) => b.starts_on <= day && day <= b.ends_on);
              const kind = pause && (pause.kind === 'rest' ? 'rest day' : 'vacation');
              const number = Number(day.slice(8));
              return (
                <td key={j}>
                  <button
                    type="button"
                    disabled={day > today}
                    aria-pressed={day === chosen}
                    aria-label={`${number}, ${formatDay(fromDay(day))}${count > 0 ? `, ${inWords(count)}` : ''}${kind ? `, ${kind}` : ''}`}
                    aria-current={day === today ? 'date' : undefined}
                    onClick={() => onChoose(day)}
                  >
                    {number}
                    {count > 0 ? <Flower blooms={count} /> : <i>{pause && 'rest'}</i>}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The more that bloomed, the bigger it is, up to five. */
function Flower({ blooms }: { blooms: number }) {
  return (
    <svg viewBox="-12 -12 24 24" aria-hidden="true">
      <g transform={`scale(${0.4 + 0.12 * Math.min(blooms, 5)})`}>
        {[0, 72, 144, 216, 288].map((turn) => (
          <ellipse key={turn} cy={-6.6} rx={4} ry={5.2} transform={`rotate(${turn})`} />
        ))}
        <circle r={2.8} />
      </g>
    </svg>
  );
}
