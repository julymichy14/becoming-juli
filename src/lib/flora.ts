// Original botanical drawings, made with math instead of image files: an ink line over a
// slightly offset color wash. Plants grow up from 0,0, and y gets smaller as they get taller.
// The same flower and stage always give the same drawing.
//
// The result is SVG written as text. It is built only from the numbers in this file, never from
// anything a person typed, so Plant.tsx can safely put it on the page.

// [wash, shadow, ink]
type Wash = [fill: string, shadow: string, line: string];
const C = {
  rose: ['#dc9ca6', '#b5596a', '#84404f'],
  blush: ['#f3d0d1', '#d98c99', '#a05c69'],
  cream: ['#fcf3dc', '#e6c987', '#9a8450'],
  white: ['#fffcf4', '#d3d3c2', '#85897a'],
  butter: ['#f0d883', '#d29b38', '#8e6926'],
  lav: ['#bcaed0', '#8570a8', '#5c4b7e'],
  blue: ['#a9c0de', '#6785ba', '#455f8e'],
  violet: ['#937bb5', '#583f7d', '#3d295d'],
  coral: ['#e3917a', '#b64c3b', '#823128'],
  leaf: ['#98aa86', '#5d7852', '#40583f'],
  pale: ['#b9c8b4', '#7f9a86', '#56705c'],
  olive: ['#8b8f58', '#555c32', '#40472a'],
  brown: ['#94704e', '#573b27', '#452f20'],
  soil: ['#c9b193', '#9a7d5d', '#7c6248'],
} satisfies Record<string, Wash>;
type Color = keyof typeof C;
// Petal and leaf outlines. The base is at 0,0 and the tip points up.
const shape = {
  point: (l: number, w: number) =>
    `M0 0C${w} ${-l * 0.28} ${w * 0.85} ${-l * 0.74} 0 ${-l}C${-w * 0.85} ${-l * 0.74} ${-w} ${-l * 0.28} 0 0Z`,
  round: (l: number, w: number) =>
    `M0 0C${-w * 0.5} ${-l * 0.15} ${-w * 1.1} ${-l * 0.6} ${-w * 0.72} ${-l * 0.85}C${-w * 0.4} ${-l * 1.05} ${w * 0.4} ${-l * 1.05} ${w * 0.72} ${-l * 0.85}C${w * 1.1} ${-l * 0.6} ${w * 0.5} ${-l * 0.15} 0 0Z`,
  notch: (l: number, w: number) =>
    `M0 0C${-w * 0.4} ${-l * 0.2} ${-w * 1.1} ${-l * 0.65} ${-w * 0.78} ${-l * 0.9}Q${-w * 0.5} ${-l * 1.04} ${-w * 0.28} ${-l * 0.95}Q0 ${-l * 1.07} ${w * 0.28} ${-l * 0.95}Q${w * 0.5} ${-l * 1.04} ${w * 0.78} ${-l * 0.9}C${w * 1.1} ${-l * 0.65} ${w * 0.4} ${-l * 0.2} 0 0Z`,
  heart: (l: number, w: number) =>
    `M0 0C${-w * 0.6} ${-l * 0.2} ${-w * 1.3} ${-l * 0.75} ${-w * 0.7} ${-l * 0.97}C${-w * 0.4} ${-l * 1.05} ${-w * 0.1} ${-l} 0 ${-l * 0.82}C${w * 0.1} ${-l} ${w * 0.4} ${-l * 1.05} ${w * 0.7} ${-l * 0.97}C${w * 1.3} ${-l * 0.75} ${w * 0.6} ${-l * 0.2} 0 0Z`,
};
type Shape = keyof typeof shape;
type Point = [x: number, y: number, angle: number];

const n = (v: number) => +v.toFixed(1);
/** Numbers that look random but are the same every time (the "mulberry32" method). */
const rng = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const tidy = (d: string) => d.replace(/-?\d+\.\d+/g, (v) => String(n(+v)));

// One petal or leaf.
const bit = (sh: Shape, l: number, w: number, x: number, y: number, a: number, c: Color, vein = false) => {
  const d = tidy(shape[sh](l, w)),
    [f, s, k] = C[c];
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)})"><path d="${d}" fill="${f}" transform="translate(0.6 0.5) scale(1.05 1.02)"/><path d="${d}" fill="${s}" opacity="0.34" transform="scale(0.62 0.6)"/><path d="${d}" fill="none" stroke="${k}" stroke-width="0.65" opacity="0.75"/>${vein ? `<path d="M0 0V${n(-l * 0.78)}" stroke="${k}" stroke-width="0.5" opacity="0.5"/>` : ''}</g>`;
};
const leaf = (p: Point, turn: number, l: number, w: number, c: Color = 'leaf') =>
  bit('point', l, w, p[0], p[1], p[2] + turn, c, true);
const dot = (x: number, y: number, r: number, c: Color) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${C[c][0]}" stroke="${C[c][2]}" stroke-width="0.5"/>`;
const speck = (x: number, y: number, r: number, c: Color, i: 0 | 1 | 2 = 1) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${C[c][i]}"/>`;
/** Keeps a list of x,y pairs as pairs, so TypeScript knows both numbers are there. */
const pairs = (...list: [x: number, y: number][]) => list;
const range = (k: number) => Array.from({ length: k }, (_, i) => i);
const ring = (k: number, sh: Shape, l: number, w: number, c: Color, turn = 0, jitter = 0, r = rng(k)) =>
  range(k)
    .map((i) => bit(sh, l * (1 + (r() - 0.5) * jitter), w, 0, 0, turn + (i * 360) / k + (r() - 0.5) * jitter * 30, c))
    .join('');
const put = (x: number, y: number, a: number, s: number, g: string) =>
  `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)}) scale(${s})">${g}</g>`;

type Stem = { at: (t: number) => Point; svg: string };
/** A curve from x0,y0 to x1,y1 that bends toward bx,by. "at" gives a point along it, from 0 to 1. */
const stem = (
  x0: number,
  y0: number,
  bx: number,
  by: number,
  x1: number,
  y1: number,
  w = 1.7,
  c: Color = 'leaf',
): Stem => {
  const q = (a: number, b: number, d: number, t: number) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * d;
  const at = (t: number): Point => {
    const dx = 2 * (1 - t) * (bx - x0) + 2 * t * (x1 - bx),
      dy = 2 * (1 - t) * (by - y0) + 2 * t * (y1 - by);
    return [q(x0, bx, x1, t), q(y0, by, y1, t), (Math.atan2(dx, -dy) * 180) / Math.PI];
  };
  const d = `M${n(x0)} ${n(y0)}Q${n(bx)} ${n(by)} ${n(x1)} ${n(y1)}`;
  return {
    at,
    svg: `<path d="${d}" fill="none" stroke="${C[c][1]}" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${C[c][0]}" stroke-width="${w * 0.35}" stroke-linecap="round"/>`,
  };
};

const five = (c: Color, mid: Color, l: number, w: number) => ring(5, 'round', l, w, c, 10) + dot(0, 0, l * 0.2, mid);

// Flower heads, centered on 0,0, about 28 across from center to tip.
const head = {
  rose: () =>
    ring(5, 'heart', 27, 17, 'rose', 20) +
    ring(5, 'heart', 21, 14, 'blush', 55) +
    ring(5, 'round', 15, 10, 'rose', 15) +
    ring(4, 'round', 9.5, 6.5, 'blush', 50) +
    `<path d="M-3.500 1.500C-4 -4 4 -5 4 0C4 4 -1 4 -1.200 1C-1.200 -1 1.500 -1.200 1.500 0.400" fill="none" stroke="${C.rose[2]}" stroke-width="0.8"/>`,
  peony: () =>
    ring(9, 'notch', 29, 12, 'blush', 0, 0.16) +
    ring(8, 'notch', 23, 10.5, 'rose', 22, 0.2) +
    ring(8, 'notch', 17, 8, 'blush', 5, 0.25) +
    ring(6, 'notch', 11, 5.5, 'rose', 30, 0.3) +
    ring(4, 'notch', 6, 3.4, 'blush', 10),
  cosmos: () =>
    ring(8, 'notch', 28, 9.5, 'blush', 8, 0.1) +
    dot(0, 0, 4.8, 'butter') +
    range(8)
      .map((i) => speck(Math.cos(i * 0.785) * 3.2, Math.sin(i * 0.785) * 3.2, 0.7, 'butter', 2))
      .join(''),
  sunflower: () =>
    ring(15, 'point', 29, 6, 'butter', 12) +
    ring(15, 'point', 26, 5.6, 'butter') +
    dot(0, 0, 11.5, 'brown') +
    range(34)
      .map((i) => {
        const a = i * 2.4,
          r = Math.sqrt(i) * 1.8;
        return speck(Math.cos(a) * r, Math.sin(a) * r, 0.75, i % 2 ? 'butter' : 'brown', 1);
      })
      .join(''),
  daisy: () =>
    ring(15, 'round', 25, 4.4, 'white', 4, 0.12) +
    dot(0, 0, 6.5, 'butter') +
    range(12)
      .map((i) => speck(Math.cos(i * 2.4) * Math.sqrt(i) * 1.5, Math.sin(i * 2.4) * Math.sqrt(i) * 1.5, 0.6, 'butter'))
      .join(''),
  poppy: () =>
    ring(3, 'round', 28, 20, 'coral', 20) +
    ring(3, 'round', 23, 17, 'coral', 80) +
    range(18)
      .map((i) => {
        const a = i * 0.349,
          r = 7.5 + (i % 3);
        return (
          `<path d="M0 0L${n(Math.cos(a) * r)} ${n(Math.sin(a) * r)}" stroke="${C.violet[2]}" stroke-width="0.5"/>` +
          speck(Math.cos(a) * r, Math.sin(a) * r, 0.9, 'violet', 2)
        );
      })
      .join('') +
    dot(0, 0, 3.6, 'olive'),
  lily: () =>
    ring(3, 'point', 32, 9.5, 'cream', 60) +
    ring(3, 'point', 33, 11, 'white', 0) +
    range(6)
      .map((i) => {
        const a = ((i * 60 + 28) * Math.PI) / 180,
          x = Math.sin(a) * 15,
          y = -Math.cos(a) * 15;
        return `<path d="M0 0Q${n(x * 0.3)} ${n(y * 0.8)} ${n(x)} ${n(y)}" fill="none" stroke="${C.leaf[1]}" stroke-width="0.7"/><ellipse cx="${n(x)}" cy="${n(y)}" rx="2.200" ry="1.100" transform="rotate(${i * 60 + 28} ${n(x)} ${n(y)})" fill="${C.butter[1]}"/>`;
      })
      .join('') +
    speck(0, 0, 2, 'leaf', 0),
  tulip: () =>
    put(
      0,
      17,
      0,
      1,
      bit('point', 39, 13, 0, 0, -15, 'rose') +
        bit('point', 39, 13, 0, 0, 15, 'rose') +
        bit('round', 36, 12.5, 0, 0, 0, 'blush', true),
    ),
  hydrangea: () => {
    const r = rng(5);
    return range(30)
      .map((i) => 29 - i)
      .map((i) => {
        const a = i * 2.4,
          d = Math.sqrt(i) * 5;
        return put(
          Math.cos(a) * d,
          Math.sin(a) * d * 0.82,
          r() * 90,
          0.92,
          ring(4, 'round', 6.6, 4.3, i % 3 ? (i % 2 ? 'blue' : 'lav') : 'blush', 45) + speck(0, 0, 0.9, 'cream', 1),
        );
      })
      .join('');
  },
  orchid: () =>
    ring(3, 'round', 17, 5.6, 'blush', 0) +
    bit('round', 18, 12, 0, 0, -78, 'blush', true) +
    bit('round', 18, 12, 0, 0, 78, 'blush', true) +
    bit('heart', 10, 5, 0, 0, 180, 'rose') +
    dot(0, 0, 2.2, 'butter'),
  violet: () =>
    bit('round', 15, 8, 0, 0, -28, 'violet') +
    bit('round', 15, 8, 0, 0, 28, 'violet') +
    bit('round', 14, 7, 0, 0, -100, 'lav') +
    bit('round', 14, 7, 0, 0, 100, 'lav') +
    bit('heart', 16, 9, 0, 0, 180, 'violet') +
    dot(0, 1, 1.8, 'butter'),
  forget: () =>
    pairs([-13, 3], [13, 2], [-7, -11], [8, -12], [0, 11], [0, -1], [-19, -7], [19, -8])
      .map(([x, y], i) => put(x, y, i * 31, 1, five('blue', 'butter', 8, 4.6)))
      .join(''),
  jasmine: () =>
    pairs([-13, 4], [13, 5], [-8, -12], [10, -11], [0, 0])
      .map(([x, y], i) => put(x, y, i * 27, 1, ring(5, 'point', 12, 4.2, 'white', 0) + speck(0, 0, 1.3, 'butter')))
      .join(''),
  cherry: () =>
    pairs([-12, 6], [12, 4], [-3, -11])
      .map(([x, y], i) =>
        put(
          x,
          y,
          i * 40,
          1,
          ring(5, 'heart', 13, 7.5, 'blush', 0) +
            range(5)
              .map((j) => {
                const a = j * 1.256 + 0.6;
                return (
                  `<path d="M0 0L${n(Math.cos(a) * 5)} ${n(Math.sin(a) * 5)}" stroke="${C.rose[1]}" stroke-width="0.5"/>` +
                  speck(Math.cos(a) * 5, Math.sin(a) * 5, 0.8, 'butter')
                );
              })
              .join(''),
        ),
      )
      .join(''),
  cornflower: () => ring(11, 'heart', 15, 4.5, 'blue') + ring(7, 'point', 7, 1.8, 'violet'),
};

/** A closed bud. */
const closed = (c: Color, l = 20, w = 7) =>
  bit('point', l, w, 0, 0, -11, c) +
  bit('point', l, w, 0, 0, 11, c) +
  bit('point', l * 1.04, w * 0.9, 0, 0, 0, c) +
  bit('point', l * 0.55, w * 0.6, 0, 1, -24, 'leaf') +
  bit('point', l * 0.55, w * 0.6, 0, 1, 24, 'leaf');

// A single flower on a leafy stem.
type Draw = (open: boolean) => string;
type Leaves = [along: number, turn: number, length: number, width: number][];
const single =
  (kind: keyof typeof head, c: Color, { h = 122, leaves = [] as Leaves, lean = 5, tilt = 0, sc = 1 } = {}): Draw =>
  (open) => {
    const top = open ? -h : -h * 0.74,
      s = stem(0, 0, -lean * 1.6, top * 0.5, lean, top);
    return (
      s.svg +
      leaves.map(([t, a, l, w]) => leaf(s.at(t), a, open ? l : l * 0.82, w)).join('') +
      (open ? put(lean, top, tilt, sc, head[kind]()) : put(lean, top + 3, s.at(1)[2], 1, closed(c)))
    );
  };
/** Several stems from one root, each given as its tip and its bend. */
const many =
  (stems: [x: number, y: number, bend: number][], draw: (s: Stem, i: number, open: boolean) => string): Draw =>
  (open) =>
    stems
      .map(([x, y, b], i) => {
        const k = open ? 1 : 0.72,
          s = stem(0, 0, b * k, y * 0.55 * k, x * k, y * k, 1.3);
        return s.svg + draw(s, i, open);
      })
      .join('');

// The three flowers in "wildflowers", from left to right.
const mix = [
  { kind: 'daisy', size: 0.66, bud: 'white' },
  { kind: 'poppy', size: 0.78, bud: 'coral' },
  { kind: 'cornflower', size: 0.95, bud: 'blue' },
] as const;

// Every plant, in bloom (open) or in bud.
const grow = {
  rose: single('rose', 'rose', {
    leaves: [
      [0.28, 52, 24, 8],
      [0.42, -50, 24, 8],
      [0.6, 48, 19, 6.5],
    ],
  }),
  peony: single('peony', 'rose', {
    h: 116,
    leaves: [
      [0.25, 50, 32, 7.5],
      [0.4, -46, 33, 7.5],
      [0.55, 44, 25, 6],
    ],
  }),
  cosmos: single('cosmos', 'rose', {
    leaves: [
      [0.25, 38, 24, 1.8],
      [0.25, 62, 20, 1.6],
      [0.42, -40, 25, 1.8],
      [0.42, -64, 20, 1.6],
      [0.58, 42, 20, 1.6],
    ],
    sc: 0.96,
  }),
  sunflower: single('sunflower', 'butter', {
    h: 124,
    leaves: [
      [0.3, 58, 30, 12],
      [0.45, -56, 31, 12],
    ],
    sc: 1.05,
  }),
  daisy: single('daisy', 'white', {
    h: 118,
    leaves: [
      [0.06, 50, 30, 5],
      [0.06, -52, 30, 5],
      [0.35, 36, 17, 3],
    ],
  }),
  poppy: single('poppy', 'coral', {
    h: 124,
    leaves: [
      [0.06, 40, 34, 5],
      [0.08, -44, 34, 5],
      [0.3, 42, 18, 3.5],
    ],
    lean: 8,
  }),
  tulip: single('tulip', 'rose', {
    h: 116,
    leaves: [
      [0.02, 15, 74, 8],
      [0.02, -19, 62, 8],
    ],
    lean: 2,
  }),
  hydrangea: single('hydrangea', 'blue', {
    h: 112,
    leaves: [
      [0.38, 62, 32, 12],
      [0.45, -62, 33, 12],
    ],
    lean: 2,
    sc: 1.05,
  }),
  lily: single('lily', 'cream', {
    h: 120,
    leaves: [
      [0.18, 40, 32, 4.5],
      [0.3, -38, 32, 4.5],
      [0.44, 40, 27, 4],
      [0.56, -40, 23, 3.6],
    ],
    tilt: 8,
  }),
  forget_me_not: many(
    [
      [-20, -98, -4],
      [2, -122, 2],
      [22, -92, 4],
    ],
    (s, i, open) =>
      leaf(s.at(0.35), i % 2 ? 42 : -42, 22, 4.5) +
      (open ? put(s.at(1)[0], s.at(1)[1], 0, 0.7, head.forget()) : put(...s.at(1), 0.55, closed('blue'))),
  ),
  jasmine: many(
    [
      [-18, -96, -2],
      [6, -122, -6],
      [24, -84, 8],
    ],
    (s, _, open) =>
      [0.3, 0.5, 0.7].map((t) => leaf(s.at(t), 54, 15, 4.5) + leaf(s.at(t), -54, 15, 4.5)).join('') +
      (open ? put(s.at(1)[0], s.at(1)[1], 0, 0.82, head.jasmine()) : put(...s.at(1), 0.55, closed('white'))),
  ),
  violet: many(
    [
      [-20, -74, -14],
      [3, -96, 6],
      [23, -68, 16],
    ],
    (s, i, open) =>
      bit('heart', 24, 13, (i - 1) * 9, -2, (i - 1) * 52 + 178 - 180, 'leaf', true) +
      (open ? put(s.at(1)[0], s.at(1)[1], (i - 1) * 8, 1, head.violet()) : put(...s.at(1), 0.6, closed('violet'))),
  ),
  orchid: (open) => {
    const k = open ? 1 : 0.8,
      s = stem(-6, 0, -22 * k, -118 * k, 30 * k, -126 * k, 1.5);
    return (
      bit('round', 42, 8, -6, 0, -58, 'leaf', true) +
      bit('round', 44, 8, -6, 0, 56, 'leaf', true) +
      s.svg +
      [0.99, 0.82, 0.64, 0.47]
        .map((t, i) => {
          const p = s.at(t);
          return open
            ? put(p[0], p[1] + (i % 2 ? 6 : -3), i * 9 - 10, 0.86 - (i ? 0 : 0.2), head.orchid())
            : put(p[0], p[1], 150, 0.36, closed('rose'));
        })
        .join('')
    );
  },
  cherry_blossom: (open) => {
    const a = stem(-10, 0, -18, -70, 16, -130, 3, 'brown'),
      b = stem(-9, -58, 2, -80, 34, -86, 1.8, 'brown');
    const spots: [Stem, number][] = [
      [a, 0.98],
      [a, 0.72],
      [a, 0.5],
      [b, 0.98],
      [b, 0.5],
    ];
    return (
      a.svg +
      b.svg +
      leaf(a.at(0.86), -50, 15, 4) +
      leaf(b.at(0.75), 40, 14, 4) +
      leaf(a.at(0.3), -44, 14, 4) +
      spots
        .map(([s, t], i) => {
          const p = s.at(t);
          return open
            ? put(p[0], p[1], i * 50, 0.78, head.cherry())
            : put(p[0], p[1], p[2] + (i % 2 ? 50 : -30), 0.42, closed('rose'));
        })
        .join('')
    );
  },
  lavender: many(
    [
      [-20, -112, -2],
      [1, -134, 2],
      [22, -106, 4],
    ],
    (s, _, open) =>
      leaf(s.at(0.12), 24, 30, 2, 'pale') +
      leaf(s.at(0.16), -26, 30, 2, 'pale') +
      range(open ? 9 : 7)
        .map((j) => {
          const p = s.at(0.58 + j * 0.05),
            z = 1 - j * 0.05,
            c = open ? (j % 2 ? 'lav' : 'violet') : j % 3 ? 'pale' : 'lav';
          return (
            bit('round', 9 * z, 3.4 * z, p[0], p[1], p[2] + 52, c) +
            bit('round', 9 * z, 3.4 * z, p[0], p[1], p[2] - 52, open ? 'lav' : 'pale') +
            bit('round', 8 * z, 3 * z, p[0], p[1], p[2], c)
          );
        })
        .join(''),
  ),
  olive: (open) => {
    const s = stem(-4, 0, -12, -66, 16, open ? -128 : -98, 1.7, 'brown');
    return (
      s.svg +
      range(open ? 12 : 7)
        .map((i) => {
          const p = s.at(0.14 + i * (open ? 0.07 : 0.115));
          return (
            leaf(p, i % 2 ? 46 : -46, 31 - i * 1.1, 5, i % 3 ? 'leaf' : 'pale') +
            (open && i % 3 === 1 ? dot(p[0] + (i % 2 ? 6 : -6), p[1] + 6, 4.3, 'olive') : '')
          );
        })
        .join('') +
      leaf(s.at(1), 0, 21, 4.4)
    );
  },
  fern: (open) => {
    const s = stem(0, 0, -14, -70, 12, open ? -134 : -96, 1.5),
      k = open ? 17 : 11;
    return (
      s.svg +
      range(k)
        .map((i) => {
          const t = 0.12 + (i * 0.84) / k,
            l = 30 * Math.sin(Math.PI * (0.22 + t * 0.74)) * (open ? 1 : 0.8);
          return leaf(s.at(t), 66, l, 3.4) + leaf(s.at(t), -66, l, 3.4, i % 2 ? 'pale' : 'leaf');
        })
        .join('') +
      leaf(s.at(1), 0, 9, 2.4)
    );
  },
  eucalyptus: (open) => {
    const s = stem(0, 0, -16, -66, 14, open ? -132 : -98, 1.5, 'brown'),
      k = open ? 9 : 6;
    return (
      s.svg +
      range(k)
        .map((i) => {
          const p = s.at(0.14 + (i * 0.8) / k),
            z = 1 - i * 0.055;
          return (
            bit('round', 21 * z, 10.5 * z, p[0], p[1], p[2] - 64, i % 3 ? 'pale' : 'leaf', true) +
            bit('round', 21 * z, 10.5 * z, p[0], p[1], p[2] + 64, 'pale', true)
          );
        })
        .join('') +
      bit('round', 13, 6, ...s.at(1), 'pale', true)
    );
  },
  rosemary: many(
    [
      [-17, -104, -8],
      [5, -134, 2],
      [24, -96, 8],
    ],
    (s, _, open) =>
      range(open ? 15 : 10)
        .map((j) => {
          const p = s.at(0.12 + j * 0.058),
            l = 14 - j * 0.4;
          return (
            leaf(p, 44, l, 1.5) +
            leaf(p, -44, l, 1.5, 'pale') +
            (open && j % 3 === 2 ? put(p[0] + 3, p[1], 20, 0.62, five('blue', 'white', 7, 3.4)) : '')
          );
        })
        .join(''),
  ),
  babys_breath: (open) => {
    const r = rng(12),
      main = stem(0, 0, -4, -50, 2, -84, 1.2);
    return (
      main.svg +
      leaf(main.at(0.3), 40, 20, 2.6) +
      leaf(main.at(0.45), -40, 20, 2.6) +
      range(open ? 11 : 6)
        .map((i) => {
          const k = open ? 11 : 6,
            a = ((-62 + (i * 124) / (k - 1)) * Math.PI) / 180,
            l = (open ? 50 : 32) + r() * 12,
            b = main.at(0.72 + (i % 3) * 0.12),
            x = b[0] + Math.sin(a) * l * 0.8,
            y = b[1] - Math.cos(a) * l,
            s = stem(b[0], b[1], b[0] + Math.sin(a) * l * 0.2, b[1] - l * 0.6, x, y, 0.7);
          return (
            s.svg +
            pairs([0, 0], [-7, 7], [7, 5])
              .map(
                ([dx, dy], j) =>
                  `<path d="M${n(s.at(0.7)[0])} ${n(s.at(0.7)[1])}L${n(x + dx)} ${n(y + dy)}" stroke="${C.leaf[1]}" stroke-width="0.5"/>` +
                  (open
                    ? put(x + dx, y + dy, j * 30, 0.62, ring(6, 'round', 6, 3.2, 'white') + speck(0, 0, 1.2, 'pale', 1))
                    : dot(x + dx, y + dy, 1.7, 'pale')),
              )
              .join('')
          );
        })
        .join('')
    );
  },
  wildflowers: many(
    [
      [-23, -98, -4],
      [3, -130, -4],
      [25, -88, 8],
    ],
    (s, i, open) =>
      leaf(s.at(0.3), i % 2 ? 40 : -40, 24, 3.4) +
      leaf(s.at(0.5), i % 2 ? -40 : 40, 18, 2.8) +
      (open
        ? put(s.at(1)[0], s.at(1)[1], 0, mix[i]?.size ?? 1, head[mix[i]?.kind ?? 'daisy']())
        : put(...s.at(1), 0.6, closed(mix[i]?.bud ?? 'white'))),
  ),
} satisfies Record<string, Draw>;

const mound = `<path d="M-21 3C-15 -5 -6 -7 1 -6C9 -6 16 -3 21 3Z" fill="${C.soil[0]}"/><path d="M-21 3C-15 -5 -6 -7 1 -6C9 -6 16 -3 21 3" fill="none" stroke="${C.soil[2]}" stroke-width="0.7" opacity="0.7"/>${pairs(
  [-9, -1],
  [-2, 1],
  [7, -2],
  [12, 1],
)
  .map(([x, y]) => speck(x, y, 0.9, 'soil'))
  .join('')}`;
const seed = `<path d="M-5 -7C-5 -13 1 -16 5 -15C6 -10 3 -5 -2 -4C-4 -4 -5 -5 -5 -7Z" fill="${C.brown[0]}" stroke="${C.brown[2]}" stroke-width="0.7"/><path d="M-3 -6C-1 -9 1 -11 3 -13" fill="none" stroke="${C.cream[0]}" stroke-width="0.7"/>`;
const sprout = () => {
  const s = stem(0, -4, -4, -20, 1, -34, 1.8);
  return s.svg + leaf(s.at(1), 52, 19, 6) + leaf(s.at(1), -56, 17, 5.5, 'pale') + leaf(s.at(1), 0, 8, 2.4);
};

export type PlantKind = keyof typeof grow;
export type Stage = 'seed' | 'sprout' | 'bud' | 'bloom';
export const stages: Stage[] = ['seed', 'sprout', 'bud', 'bloom'];

/** What each flower is called, and what it often stands for. In the order of the picker. */
export const flowers: Record<PlantKind, { name: string; meaning: string }> = {
  olive: { name: 'Olive branch', meaning: 'peace' },
  rose: { name: 'Rose', meaning: 'love' },
  cosmos: { name: 'Cosmos', meaning: 'harmony' },
  lavender: { name: 'Lavender', meaning: 'calm' },
  sunflower: { name: 'Sunflower', meaning: 'warmth' },
  forget_me_not: { name: 'Forget-me-not', meaning: 'remembrance' },
  peony: { name: 'Peony', meaning: 'good wishes' },
  lily: { name: 'Lily', meaning: 'renewal' },
  tulip: { name: 'Tulip', meaning: 'new beginnings' },
  daisy: { name: 'Daisy', meaning: 'simplicity' },
  cherry_blossom: { name: 'Cherry blossom', meaning: 'the beauty of a moment' },
  hydrangea: { name: 'Hydrangea', meaning: 'gratitude' },
  orchid: { name: 'Orchid', meaning: 'refinement' },
  poppy: { name: 'Poppy', meaning: 'rest' },
  jasmine: { name: 'Jasmine', meaning: 'grace' },
  violet: { name: 'Violet', meaning: 'faithfulness' },
  eucalyptus: { name: 'Eucalyptus', meaning: 'protection' },
  babys_breath: { name: 'Baby’s breath', meaning: 'lasting affection' },
  rosemary: { name: 'Rosemary', meaning: 'memory' },
  wildflowers: { name: 'Wildflowers', meaning: 'freedom' },
  fern: { name: 'Fern', meaning: 'sincerity' },
};
export const plantKinds = Object.keys(flowers) as PlantKind[];

/** Timers grow through all four stages. Everything else goes straight from seed to bloom. */
export function growthStage(done: boolean, timerProgress?: number): Stage {
  if (done) return 'bloom';
  if (timerProgress === undefined) return 'seed';
  return timerProgress < 0.5 ? 'sprout' : 'bud';
}

// These look best as tall sprays behind the others. The rest show their heads in front.
const sprays: PlantKind[] = [
  'lavender',
  'olive',
  'fern',
  'eucalyptus',
  'rosemary',
  'babys_breath',
  'wildflowers',
  'cherry_blossom',
  'orchid',
  'tulip',
  'jasmine',
  'forget_me_not',
  'violet',
];
const heads: Partial<Record<PlantKind, () => string>> = head;

/** The space a bouquet needs, as an SVG viewBox. */
export const bouquetBox = { x: -124, y: -196, width: 248, height: 264 };

/**
 * A bouquet with one stem for every bloom, such as [['lily', 7], ['lavender', 5]].
 * The same blooms always give the same bouquet.
 */
export function drawBouquet(blooms: [kind: PlantKind, count: number][], ribbon = '#d8a5ad') {
  const back: PlantKind[] = [];
  const front: PlantKind[] = [];
  // Deal one of each kind in turn, so the flowers are mixed through the bouquet.
  for (let round = 0; blooms.some(([, count]) => count > round); round++) {
    for (const [kind, count] of blooms) if (count > round) (sprays.includes(kind) ? back : front).push(kind);
  }

  // Sprays fan out from the ribbon. With many of them, they stand in rows of eleven.
  const fan = back
    .map((kind, i) => {
      const row = Math.floor(i / 11);
      const inRow = Math.min(11, back.length - row * 11);
      const side = inRow < 2 ? 0 : (i % 11) / (inRow - 1) - 0.5; // from -0.5, left, to 0.5, right
      return put(0, 0, side * (88 - row * 9), 1.28 - Math.abs(side) * 0.25 - row * 0.1, grow[kind](true));
    })
    .join('');
  const leaves = [-58, -44, 44, 58]
    .map((a, i) => bit('point', 84, 9, 0, -14, a, i % 2 ? 'leaf' : 'pale', true))
    .join('');

  // Heads fill a circle from the middle outwards, the way seeds sit in a sunflower.
  // The more there are, the smaller each one is, so the bouquet keeps its size.
  const size = Math.min(1, 3.5 / Math.sqrt(front.length + 1));
  const spots = front
    .map((kind, i) => {
      const angle = i * 2.39996 + 0.6;
      const far = Math.sqrt(i + 0.25) * 25 * size;
      return { kind, i, far, x: Math.cos(angle) * far * 1.1, y: -98 + Math.sin(angle) * far * 0.84 };
    })
    .sort((a, b) => b.far - a.far); // the middle one is drawn last, on top
  const stems = spots.map(({ x, y }) => stem(0, 0, x * 0.25, y * 0.5, x, y, 1.5).svg).join('');
  const flowerHeads = spots
    .map(({ kind, i, x, y }) => put(x, y, x * 0.45 + (i % 3) * 8, size * 0.98, heads[kind]?.() ?? ''))
    .join('');

  const ends = range(9)
    .map((i) => stem(0, -4, (i - 4) * 1.5, 24, (i - 4) * 5.5, 52 + (i % 3) * 5, 1.7).svg)
    .join('');
  const bow = `<g fill="${ribbon}" stroke="#84404f" stroke-width=".8"><path d="M-3 2C-12 22 -22 34 -17 60L-11 54L-6 61C-10 40 0 22 3 4Z"/><path d="M3 2C10 20 24 30 21 54L15 50L10 57C12 38 4 20 -2 4Z"/><path d="M0 0C-14 -17 -37 -16 -34 -1C-32 11 -14 9 0 2Z"/><path d="M0 0C14 -17 37 -16 34 -1C32 11 14 9 0 2Z"/><rect x="-7" y="-6" width="14" height="13" rx="4"/></g>`;
  return fan + leaves + stems + ends + flowerHeads + bow;
}

const drawings = new Map<string, string>();

/** The drawing as SVG text. Kept after the first time, because lists ask for the same ones often. */
export function drawPlant(kind: PlantKind, stage: Stage) {
  const key = `${kind} ${stage}`;
  let drawing = drawings.get(key);
  if (!drawing) {
    drawing = (stage === 'seed' ? seed : stage === 'sprout' ? sprout() : grow[kind](stage === 'bloom')) + mound;
    drawings.set(key, drawing);
  }
  return drawing;
}
