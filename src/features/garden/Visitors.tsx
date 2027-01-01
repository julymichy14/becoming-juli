import styles from './Visitors.module.css';

const n = (value: number) => value.toFixed(1);

/** The edge of a hedgehog: a dome whose points go out and in. */
const spines = Array.from({ length: 27 }, (_, i) => {
  const turn = Math.PI * (1.06 - (i / 26) * 0.9);
  const far = i % 2 ? 1.2 : 1;
  return `${n(-4 + Math.cos(turn) * 19 * far)} ${n(-7 - Math.sin(turn) * 16 * far)}`;
});
const quills = [
  [-17, -10],
  [-11, -9],
  [-5, -10],
  [-15, -15],
  [-9, -15],
  [-3, -16],
  [-11, -19],
  [-5, -20],
  [1, -12],
  [2, -18],
] as const;

function Hedgehog() {
  return (
    <g stroke="#452f20" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round">
      {[-13, -6, 5, 11].map((x, i) => (
        <g key={x} transform={`translate(${x} -4)`}>
          <path
            d="M-2 0V3Q-2 4.500 0 4.500H3Q3.500 3 1.800 2.600V0Z"
            fill="#c9a987"
            className={i % 2 ? styles.leg : styles.otherLeg}
          />
        </g>
      ))}
      <path
        d="M-20 -3C-22 -8 -12 -13 4 -18C13 -21 19 -14 23 -9.500C26 -8 27 -6 25 -4.500C19 -2.500 4 -1.500 -20 -3Z"
        fill="#f0dcbc"
      />
      <path d={`M${spines.join('L')}Q9 -10 5 -5Q-8 -3 -22 -5Z`} fill="#94704e" />
      {quills.map(([x, y]) => (
        <path key={`${x}${y}`} d={`M${x} ${y}l-2.500 -3.500`} stroke="#573b27" opacity="0.7" />
      ))}
      <ellipse cx="11" cy="-15.500" rx="2.600" ry="2.900" fill="#dcb893" />
      <circle cx="17" cy="-10.500" r="1.300" fill="#2c1e15" stroke="none" />
      <circle cx="17.500" cy="-11" r="0.450" fill="#fff" stroke="none" />
      <ellipse cx="14.500" cy="-7.300" rx="2" ry="1.300" fill="#d98c99" opacity="0.65" stroke="none" />
      <circle cx="25.800" cy="-6.800" r="1.700" fill="#452f20" />
      <path d="M21.500 -5.200Q20 -4 18.500 -4.800" fill="none" />
      {/* It carries a daisy home */}
      <g transform="translate(-9 -25)" stroke="#85897a" strokeWidth="0.4">
        {[0, 60, 120, 180, 240, 300].map((turn) => (
          <ellipse key={turn} cy="-3" rx="1.600" ry="2.600" fill="#fffcf4" transform={`rotate(${turn})`} />
        ))}
        <circle r="1.600" fill="#f0d883" stroke="#8e6926" />
      </g>
    </g>
  );
}

function Rabbit() {
  return (
    <g stroke="#7c6248" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round" className={styles.hop}>
      <circle cx="-22" cy="-13" r="4.800" fill="#fffcf4" />
      <path d="M7 -9C8 -5 9 -2 13 -1.500Q14 0 12 0H6C4 -3 3 -6 3 -9Z" fill="#ead6b6" />
      <path
        d="M-21 -9C-22 -19 -12 -25 -2 -23C8 -22 13 -16 11 -9C9 -3 -2 -1.500 -10 -1.500C-16 -1.500 -20 -4 -21 -9Z"
        fill="#f6e9d3"
      />
      <path d="M8 -31C2 -38 0 -47 3 -52C8 -49 12 -40 12 -32Z" fill="#ead6b6" />
      <path d="M12 -32C9 -41 10 -50 14 -54C18 -49 18 -39 16 -31Z" fill="#f6e9d3" />
      <path d="M13 -35C12 -41 12.500 -46 14 -49C16 -45 16 -40 15 -35Z" fill="#f3d0d1" stroke="none" />
      <path
        d="M3 -25C3 -32 10 -35 16 -33C22 -31 25 -26 23.500 -22C22 -18 14 -16 9 -17.500C5 -18.500 3 -21 3 -25Z"
        fill="#f6e9d3"
      />
      <circle cx="16" cy="-26.500" r="1.500" fill="#2c1e15" stroke="none" />
      <circle cx="16.600" cy="-27.100" r="0.500" fill="#fff" stroke="none" />
      <ellipse cx="14" cy="-21.800" rx="2.300" ry="1.400" fill="#d98c99" opacity="0.6" stroke="none" />
      <path d="M22.300 -25.300Q24.800 -25.500 24 -23.500Q23 -22.800 22.300 -25.300Z" fill="#d98c99" />
      <path
        d="M-4 -9C-5 -15 -13 -16 -17 -11C-20 -6 -17 -1 -12 -0.500H1Q3 -2 0 -3.500C-3 -4 -4 -6 -4 -9Z"
        fill="#f6e9d3"
      />
    </g>
  );
}

function Butterfly({ wing, tip, line }: { wing: string; tip: string; line: string }) {
  return (
    <g stroke={line} strokeWidth="0.6" strokeLinejoin="round" transform="rotate(18)">
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <g className={styles.wing}>
            <path d="M0 0C3 -9 11 -12 13 -8C14 -3 7 1 0 1Z" fill={wing} />
            <path d="M0 1C6 1 10 4 8 8C5 11 1 6 0 2Z" fill={tip} />
            <circle cx="9.500" cy="-6.500" r="1.400" fill="#fffcf4" stroke="none" />
          </g>
        </g>
      ))}
      <path d="M0 -4V6" stroke="#452f20" strokeWidth="1.500" strokeLinecap="round" />
      <path d="M0 -4Q-1 -8 -3.500 -9M0 -4Q1 -8 3.500 -9" fill="none" stroke="#452f20" strokeWidth="0.500" />
    </g>
  );
}

/**
 * Small animals that come by on Today: first a hedgehog, later a rabbit, and two butterflies. Only decoration.
 * The inner picture hides them at the edges, or they would walk out over the page.
 */
export function Visitors({ width, ground }: { width: number; ground: number }) {
  return (
    <svg
      x="0"
      y="-80"
      width={width}
      height={ground + 100}
      viewBox={`0 -80 ${width} ${ground + 100}`}
      className={styles.visitors}
    >
      <g className={styles.butterfly}>
        <Butterfly wing="#bcaed0" tip="#f3d0d1" line="#5c4b7e" />
      </g>
      <g className={styles.otherButterfly}>
        <Butterfly wing="#f0d883" tip="#e3917a" line="#8e6926" />
      </g>
      <g transform={`translate(0 ${ground})`}>
        <g className={styles.rabbit}>
          <Rabbit />
        </g>
        <g className={styles.hedgehog}>
          <Hedgehog />
        </g>
      </g>
    </svg>
  );
}
