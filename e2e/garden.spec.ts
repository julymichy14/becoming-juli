import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectAccessible } from './helpers';

// The saved session keeps the garden still, see auth.setup.ts
test.beforeEach(async ({ page }) => {
  await page.goto('./#/settings');
  await page.getByRole('checkbox', { name: /Let the garden move/ }).check();
});

/** How far the flowers on the page are bent, all together. */
const bend = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-sway]')]
      .map((plant) => Number(/skewX\(([-\d.]+)/.exec(plant.getAttribute('transform') ?? '')?.[1] ?? 0))
      .reduce((sum, degrees) => sum + Math.abs(degrees), 0),
  );

/** Moves the cursor over the flowers behind the book, and tells how far they bent at most. */
async function wave(page: Page) {
  let most = 0;
  // One slow sweep to the right, like a hand. Fast moves to both sides would cancel each other.
  await page.mouse.move(700, 60);
  for (let x = 710; x <= 1150; x += 10) {
    await page.mouse.move(x, 60);
    await page.waitForTimeout(12);
    most = Math.max(most, await bend(page));
  }
  return most;
}

test('the cursor makes a breeze, and Settings can stop the garden', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A phone has no cursor');
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto('./#/today');
  const animals = page.locator('[data-garden] svg svg');
  await expect(animals).toBeVisible();
  expect(await wave(page)).toBeGreaterThan(1);
  await expect.poll(() => bend(page), { timeout: 15_000 }).toBe(0); // and they come to rest

  await page.goto('./#/settings');
  await page.getByRole('checkbox', { name: /Let the garden move/ }).uncheck();
  await page.goto('./#/today');
  await page.reload(); // it is remembered
  await expect(animals).toBeHidden();
  expect(await wave(page)).toBe(0);
});

test('nothing moves when the device asks for reduced motion', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/today');
  await expect(page.locator('[data-garden]')).toBeVisible();
  await expect(page.locator('[data-garden] svg svg')).toBeHidden();
  if (!isMobile) expect(await wave(page)).toBe(0);
});

test('the page with the walking animals is accessible', async ({ page }) => {
  await page.goto('./#/today');
  await expect(page.locator('[data-garden] svg svg')).toBeVisible();
  await expectAccessible(page);
});
