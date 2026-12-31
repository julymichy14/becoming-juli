// Plants are drawn with math instead of image files: a curved stem, plus
// leaves placed at points along it. The same input always draws the same plant.

export type PlantKind = 'olive' | 'fern' | 'cosmos' | 'lavender';

export type Leaf = {
  x: number;
  y: number;
  angle: number; // degrees; 0 points straight up
  length: number;
  width: number;
  color: string; // a CSS variable from tokens.css
};

export type Stem = { from: Point; bend: Point; to: Point };
export type Plant = { stems: Stem[]; leaves: Leaf[]; center?: Point };
type Point = [x: number, y: number];

/** A point on the stem's quadratic Bézier curve. t runs from 0 (base) to 1 (tip). */
export function pointOnStem({ from, bend, to }: Stem, t: number) {
  const curve = (a: number, b: number, c: number) =>
    (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c;
  const slope = (a: number, b: number, c: number) => 2 * (1 - t) * (b - a) + 2 * t * (c - b);

  const dx = slope(from[0], bend[0], to[0]);
  const dy = slope(from[1], bend[1], to[1]);
  return {
    x: curve(from[0], bend[0], to[0]),
    y: curve(from[1], bend[1], to[1]),
    // SVG's y axis points down, so negate it to measure from "up".
    angle: (Math.atan2(dx, -dy) * 180) / Math.PI,
  };
}

/** A pointed leaf whose base is at 0,0 and whose tip points up. */
export function leafPath(length: number, width: number) {
  const low = -length * 0.28;
  const high = -length * 0.74;
  const inner = width * 0.85;
  return `M0 0C${width} ${low} ${inner} ${high} 0 ${-length}C${-inner} ${high} ${-width} ${low} 0 0Z`;
}

function leafAt(stem: Stem, t: number, turn: number, length: number, width: number, color: string): Leaf {
  const p = pointOnStem(stem, t);
  return { x: p.x, y: p.y, angle: p.angle + turn, length, width, color };
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function olive(): Plant {
  const stem: Stem = { from: [36, 102], bend: [34, 55], to: [52, 14] };
  const sides = range(9).map((i) =>
    leafAt(stem, 0.14 + i * 0.095, i % 2 ? 48 : -48, 25 - i * 1.2, 4.6, i % 3 ? '--leaf' : '--leaf-light'),
  );
  return { stems: [stem], leaves: [...sides, leafAt(stem, 1, -10, 17, 4, '--leaf')] };
}

function fern(): Plant {
  const stem: Stem = { from: [40, 103], bend: [30, 55], to: [50, 6] };
  const leaves = range(14).flatMap((i) => {
    const t = 0.12 + i * 0.062;
    const length = 23 * Math.sin(Math.PI * (0.24 + t * 0.72));
    return [
      leafAt(stem, t, 66, length, 2.9, '--leaf'),
      leafAt(stem, t, -66, length, 2.9, '--leaf-light'),
    ];
  });
  return { stems: [stem], leaves };
}

function cosmos(): Plant {
  const stem: Stem = { from: [44, 103], bend: [50, 66], to: [42, 34] };
  const petals = range(8).map((i) => ({
    x: 42,
    y: 30,
    angle: i * 45 + 8,
    length: 23,
    width: 7.5,
    color: i % 2 ? '--petal' : '--petal-light',
  }));
  return {
    stems: [stem],
    leaves: [
      leafAt(stem, 0.35, 44, 26, 4, '--leaf'),
      leafAt(stem, 0.55, -46, 22, 3.6, '--leaf'),
      ...petals,
    ],
    center: [42, 30],
  };
}

function lavender(): Plant {
  const stems: Stem[] = [
    { from: [38, 103], bend: [40, 60], to: [28, 20] },
    { from: [42, 103], bend: [44, 56], to: [46, 9] },
    { from: [46, 103], bend: [50, 66], to: [64, 26] },
  ];
  const buds = stems.flatMap((stem) =>
    range(8).flatMap((i) => {
      const t = 0.58 + i * 0.058;
      return [leafAt(stem, t, 38, 8.5, 3, '--mauve'), leafAt(stem, t, -38, 8.5, 3, '--petal')];
    }),
  );
  return { stems, leaves: buds };
}

export const plants: Record<PlantKind, Plant> = {
  olive: olive(),
  fern: fern(),
  cosmos: cosmos(),
  lavender: lavender(),
};
