import styles from './Color.module.css';
import { answers, mostPoints, readTest, sentences } from './sentences';
import { moodOf, moods } from './moods';

type Props = { given: (number | undefined)[]; onAnswer: (sentence: number, answer: number) => void };

/** One row of four answers for each sentence. Nothing here is stored. */
export function ColorTest({ given, onAnswer }: Props) {
  const done = sentences.filter((_, i) => given[i] !== undefined).length;
  return (
    <div>
      <p>How true was each of these? Your answers are not saved. They only help you find the color.</p>
      {sentences.map(({ text }, i) => (
        <fieldset key={text} className={styles.sentence}>
          <legend>{text}</legend>
          <div className={styles.answers}>
            {answers.map((answer, points) => (
              <label key={answer}>
                <input
                  type="radio"
                  name={`sentence-${i}`}
                  checked={given[i] === points}
                  onChange={() => onAnswer(i, points)}
                />
                {answer}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <p className={styles.count} aria-live="polite">
        {done < sentences.length ? `${done} of ${sentences.length} answered` : 'All answered. Your color is below.'}
      </p>
    </div>
  );
}

const names = (ids: string[]) => new Intl.ListFormat('en-US').format(ids.map((id) => moodOf(id)?.name ?? id));

/** What the answers say, with the points, so you can see where it comes from. */
export function TestResult({ result }: { result: NonNullable<ReturnType<typeof readTest>> }) {
  const { points, strongest } = result;
  const order = moods.filter(({ id }) => points[id]).sort((a, b) => (points[b.id] ?? 0) - (points[a.id] ?? 0));
  return (
    <section className={styles.result}>
      <h2>
        {strongest.length === 1
          ? `The day sounds most like ${names(strongest)}`
          : strongest.length > 1
            ? `${names(strongest)} were equally strong`
            : 'Nothing stood out'}
      </h2>
      <p>
        {strongest.length === 1
          ? 'It is only a suggestion. You know your day best, so you can choose another one.'
          : strongest.length > 1
            ? 'Which one was more the day?'
            : 'Choose the color that fits best.'}
      </p>
      {order.length > 0 && (
        <ul className={styles.points}>
          {order.map(({ id, name, color }) => (
            <li key={id}>
              <span>{name}</span>
              <span className={styles.bar} aria-hidden="true">
                <span style={{ width: `${(100 * (points[id] ?? 0)) / mostPoints}%`, background: color }} />
              </span>
              <span>
                {points[id]} of {mostPoints}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
