import { PlantDrawing } from '../../components/Plant';
import { growthStage } from '../../lib/flora';
import { useMsLeft, type FocusTimer } from '../focus/useFocusTimer';
import { Visitors } from '../garden/Visitors';
import { plantKind, type HabitDay } from '../habits/useHabits';
import styles from './TodayPage.module.css';

const width = 480;
const height = 300;
const ground = height - 34;
const frame = { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMax slice', fill: 'none' };
const wildflowerColors = ['#fcf3dc', '#bcaed0', '#f3d0d1', '#dc9ca6', '#f0d883'];

/** Where each plant stands. More than six make two rows, with the back row smaller and higher up. */
export function placePlants(count: number) {
  const back = count > 6 ? Math.floor(count / 2) : 0;
  const row = (size: number, y: number, scale: number) => {
    const step = width / size;
    return Array.from({ length: size }, (_, i) => ({
      x: step * (i + 0.5),
      y: y + (i % 2) * 7,
      scale: Math.min(scale, step / 72),
    }));
  };
  return [...row(back, ground - 24, 1), ...row(count - back, ground + 8, 1.4)];
}

/**
 * Today's habits as plants. It shows the same thing as the list, so screen readers skip it.
 */
export function Garden({ habits, timer }: { habits: HabitDay[]; timer: FocusTimer | null }) {
  const msLeft = useMsLeft(timer ?? { endsAt: null, msLeft: 0 });
  const places = placePlants(habits.length);

  return (
    <div className={styles.garden} data-garden aria-hidden="true">
      <svg {...frame}>
        <circle cx="384" cy="44" r="27" fill="#ead99b" />
        <path d="M0 196C94 146 172 168 250 200C334 154 412 150 480 188V300H0Z" fill="#b9acc9" opacity="0.55" />
        <path d="M0 236C120 206 214 224 288 240C386 214 428 220 480 232V300H0Z" fill="#98aa86" opacity="0.7" />
        <path d="M0 260C146 250 334 270 480 258V300H0Z" fill="#788969" />
        {habits.map((habit, i) => {
          const place = places[i];
          if (!place) return null;
          const growing = timer?.habitId === habit.habit_id;
          const stage = growthStage(habit.completed_at !== null, growing ? 1 - msLeft / timer.targetMs : undefined);
          return (
            <g key={habit.habit_id}>
              <g transform={`translate(${place.x} ${place.y}) scale(${place.scale})`}>
                <PlantDrawing kind={plantKind(habit.plant)} stage={stage} />
              </g>
              {/* Every bloom brings a few small flowers to the grass, so the day gets more colorful. */}
              {stage === 'bloom' &&
                [-22, 6, 27].map((away, j) => (
                  <circle
                    key={away}
                    cx={place.x + away}
                    cy={ground + 16 + ((i * 5 + j * 7) % 12)}
                    r="2.6"
                    fill={wildflowerColors[(i + j) % wildflowerColors.length]}
                  />
                ))}
            </g>
          );
        })}
      </svg>
      {/* A layer of its own, so a walking hedgehog does not make the browser paint the whole garden again */}
      <svg {...frame} className={styles.visitors}>
        <Visitors width={width} ground={height - 5} />
      </svg>
    </div>
  );
}
