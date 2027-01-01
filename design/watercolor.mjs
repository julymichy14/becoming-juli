// Paints the watercolor pictures in src/assets. Run again after a change: node design/watercolor.mjs
//
// For every point it works out how much pigment lies there. Three things make that look like watercolor:
// the outline wanders, the inside is uneven because water carries the paint around, and the edge is
// sharp and a little darker where the paint dried, but soft where the paper was still wet.
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (from, to, v) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// Smooth randomness: a fixed random number on every corner of a grid, blended in between. Always the same picture.
const corner = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const noise = (x, y) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [smooth(0, 1, x - i), smooth(0, 1, y - j)];
  return mix(mix(corner(i, j), corner(i + 1, j), u), mix(corner(i, j + 1), corner(i + 1, j + 1), u), v);
};
/** Large waves with smaller and smaller ones on top. About 0 to 1, mostly near 0.5. */
const cloud = (x, y) =>
  (noise(x, y) * 8 + noise(x * 2, y * 2) * 4 + noise(x * 4, y * 4) * 2 + noise(x * 8, y * 8)) / 15;

/** How much pigment of one stain lies at a point, from 0 to 1. */
function pigment(x, y, [cx, cy, rx, ry, strength], id) {
  const shift = id * 17.3;
  const wx = x + (cloud(x / 170 + shift, y / 170) - 0.5) * 260 + (cloud(x / 30, y / 30 + shift) - 0.5) * 26;
  const wy = y + (cloud(x / 170, y / 170 + shift + 40) - 0.5) * 200 + (cloud(x / 30 + shift, y / 30) - 0.5) * 26;
  const inside = 1 - Math.hypot((wx - cx) / rx, (wy - cy) / ry);
  if (inside < 0) return 0;
  const wet = smooth(0.4, 0.62, cloud(x / 210 + shift, y / 210 + 9));
  const body = smooth(0, mix(0.035, 0.75, wet), inside);
  const rim = Math.exp(-(((inside - 0.02) / 0.03) ** 2)) * (1 - wet) * 0.35;
  const water = mix(0.25, 1.15, smooth(0.3, 0.7, cloud(x / 130 + shift + 5, y / 130)));
  const paper = 0.93 + noise(x / 2.2, y / 2.2) * 0.14;
  return Math.min(1, strength * (body * water + rim) * paper);
}

/** Small round splashes: [x, y, radius, strength] */
const splash = (x, y, spots) =>
  spots.reduce((most, [sx, sy, r, s]) => {
    const far = Math.hypot(x - sx, y - sy) / r;
    return far > 1 ? most : Math.max(most, s * (0.55 + 0.45 * smooth(0.5, 0.95, far)) * (1 - smooth(0.9, 1, far)));
  }, 0);
const spots = (cx, cy, spreadX, spreadY, count, id) =>
  Array.from({ length: count }, (_, i) => [
    cx + (corner(i, id) + corner(i, id + 1) - 1) * spreadX,
    cy + (corner(i, id + 2) + corner(i, id + 3) - 1) * spreadY,
    1.6 + corner(i, id + 4) ** 4 * 11,
    0.3 + corner(i, id + 5) * 0.4,
  ]);

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Transparent paints on top of each other: each one lets part of the light through. */
function paint(width, height, stains, drops) {
  const data = new Uint8ClampedArray(width * height * 4);
  const layers = [
    ...stains.map(([color, ...stain], id) => [rgb(color), (x, y) => pigment(x, y, stain, id + 1)]),
    ...drops.map(([color, list]) => [rgb(color), (x, y) => splash(x, y, list)]),
  ];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const light = [1, 1, 1];
      for (const [color, amount] of layers) {
        const a = amount(x, y);
        if (a > 0) for (let c = 0; c < 3; c++) light[c] *= mix(1, color[c], a);
      }
      const alpha = 1 - Math.min(...light);
      const at = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) data[at + c] = alpha ? (255 * (light[c] - 1 + alpha)) / alpha : 0;
      data[at + 3] = alpha * 255;
    }
  }
  return { width, height, data };
}

const [rose, lavender, butter, plum] = ['#ecaab4', '#c0b2dc', '#f6dc92', '#c98497'];
const pictures = {
  // Behind the tabs. Neighbours touch only a little, or the colors turn to mud.
  sky: paint(
    2400,
    300,
    [
      [rose, 90, 110, 330, 230, 0.75],
      [lavender, 560, 170, 330, 200, 0.65],
      [butter, 960, 120, 270, 190, 0.6],
      [rose, 1330, 170, 320, 200, 0.75],
      [lavender, 1730, 120, 310, 210, 0.8],
      [butter, 2040, 190, 220, 190, 0.7],
      [rose, 2330, 110, 250, 230, 0.8],
    ],
    [
      [plum, spots(1480, 140, 420, 170, 30, 3)],
      [plum, spots(2150, 140, 300, 170, 26, 21)],
      [lavender, spots(820, 130, 420, 160, 22, 33)],
    ],
  ),
  // Of the others only the shape is used; CSS gives them the color of the open section
  corner: paint(
    900,
    700,
    [
      ['#000000', 650, 540, 430, 290, 0.8],
      ['#000000', 840, 300, 190, 300, 0.7],
      ['#000000', 330, 660, 300, 110, 0.6],
    ],
    [['#000000', spots(420, 380, 330, 210, 34, 5)]],
  ),
  pool: paint(
    1000,
    1000,
    [
      ['#000000', 170, 170, 400, 320, 0.8],
      ['#000000', 850, 430, 380, 400, 0.8],
      ['#000000', 330, 860, 520, 320, 0.85],
    ],
    [['#000000', spots(620, 210, 420, 220, 30, 8)]],
  ),
  // One loose stain, for here and there
  spot: paint(
    800,
    700,
    [
      ['#000000', 400, 330, 270, 200, 0.85],
      ['#000000', 290, 450, 170, 130, 0.6],
    ],
    [['#000000', spots(430, 380, 330, 280, 30, 12)]],
  ),
};

// Node cannot write WebP by itself, a browser can.
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, { width, height, data }] of Object.entries(pictures)) {
  const url = await page.evaluate(
    ([width, height, text, size]) => {
      const canvas = Object.assign(document.createElement('canvas'), { width, height });
      const small = Object.assign(document.createElement('canvas'), { width: width * size, height: height * size });
      const bytes = Uint8ClampedArray.from(atob(text), (c) => c.charCodeAt(0));
      canvas.getContext('2d').putImageData(new ImageData(bytes, width, height), 0, 0);
      small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
      return small.toDataURL('image/webp', 0.7);
    },
    [width, height, Buffer.from(data).toString('base64'), name === 'sky' ? 1 : 0.7],
  );
  await writeFile(
    new URL(`../src/assets/watercolor-${name}.webp`, import.meta.url),
    Buffer.from(url.split(',')[1], 'base64'),
  );
}
await browser.close();
