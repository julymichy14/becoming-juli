import { leafPath, plants, type PlantKind } from '../lib/botanicals';

type Props = {
  kind: PlantKind;
  /** Line drawing when false, colored in when true. */
  colored?: boolean;
  className?: string;
};

/** Decorative, so screen readers skip it. Say the status in text as well. */
export function Plant({ kind, colored = false, className }: Props) {
  const { stems, leaves, center } = plants[kind];
  const fill = (color: string) => (colored ? `var(${color})` : 'none');

  return (
    <svg
      viewBox="0 -4 84 110"
      className={className}
      color={colored ? '#3f5539' : '#7b8570'}
      stroke="currentColor"
      strokeWidth="0.9"
      strokeLinecap="round"
      fill="none"
      aria-hidden="true"
    >
      {stems.map(({ from, bend, to }) => (
        <path key={String(from)} d={`M${from}Q${bend} ${to}`} strokeWidth="1.2" />
      ))}
      {leaves.map((leaf, i) => (
        <g key={i} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.angle})`}>
          <path d={leafPath(leaf.length, leaf.width)} fill={fill(leaf.color)} />
          <path d={`M0 0V${-leaf.length * 0.8}`} strokeWidth="0.6" opacity="0.55" />
        </g>
      ))}
      {center && <circle cx={center[0]} cy={center[1]} r="4.6" fill={fill('--pollen')} />}
    </svg>
  );
}
