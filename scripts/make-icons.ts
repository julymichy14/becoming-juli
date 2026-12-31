// Draws the app icons from the cosmos plant. Run with: npm run icons
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { leafPath, plants } from '../src/lib/botanicals.ts';

const colors: Record<string, string> = { '--petal': '#ecbfbd', '--petal-light': '#f3d2ce' };
const petals = plants.cosmos.leaves
  .filter((leaf) => leaf.color in colors)
  .map(
    (leaf) =>
      `<path transform="rotate(${leaf.angle})" d="${leafPath(leaf.length, leaf.width)}" fill="${colors[leaf.color]}"/>`,
  )
  .join('');

// `room` is half the width of the drawing area: a bigger number leaves a wider margin.
const svg = (size: number, room: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-room} ${-room} ${room * 2} ${room * 2}">
    <rect x="${-room}" y="${-room}" width="100%" height="100%" fill="#4b6146"/>
    <g stroke="#3a4d36" stroke-width="0.7">${petals}<circle r="4.6" fill="#d9b266"/></g>
  </svg>`;

const icons = [
  { file: 'icon-192.png', size: 192, room: 30 },
  { file: 'icon-512.png', size: 512, room: 30 },
  { file: 'apple-touch-icon.png', size: 180, room: 30 },
  // Android may crop this one to a circle, so the flower stays in the middle.
  { file: 'icon-maskable-512.png', size: 512, room: 36 },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, room } of icons) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0">${svg(size, room)}</body>`);
  await writeFile(`public/${file}`, await page.screenshot());
}
await browser.close();
