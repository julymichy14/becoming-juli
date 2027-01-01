import { expect, test } from '@playwright/test';
import { expectAccessible, signInToNewAccount } from './helpers';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });

test('a name, a verse and a new flower reach Today', async ({ page }, info) => {
  await signInToNewAccount(page, info, 'bloom');
  await page.goto('./#/today');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Good (morning|afternoon|evening)$/);
  await expect(page.locator('blockquote')).toHaveCount(0);

  await page.goto('./#/settings');
  await page.getByLabel('What should it call you?').fill('Rose');
  await page.getByLabel('Show a Bible verse').check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.')).toBeVisible();

  await page.goto('./#/habits/new');
  await page.getByLabel('Name').fill('Read');
  await page.getByLabel('Forget-me-not').check();
  await page.getByRole('button', { name: 'Add habit' }).click();
  await page.getByRole('link', { name: 'Read' }).click();
  await expect(page.getByLabel('Forget-me-not')).toBeChecked();

  await page.goto('./#/today');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/, Rose$/);
  await expect(page.locator('blockquote')).toBeVisible();
  await expectAccessible(page);
});

test('the journal fits every screen', async ({ page }, info) => {
  await signInToNewAccount(page, info, 'layout');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const heading = page.getByRole('heading', { level: 1 });
  const add = page.getByRole('link', { name: 'Add a habit' });

  for (const [width, height, tabs, twoPages] of [
    [320, 640, 4, false],
    [390, 844, 4, false],
    [820, 1180, 5, false],
    [1180, 820, 5, true],
    [1280, 800, 5, true],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(nav.getByRole('link')).toHaveCount(tabs);
    await expect(page.getByRole('link', { name: 'Settings' })).toHaveCount(1);
    const left = await heading.boundingBox();
    const right = await add.boundingBox();
    expect((right?.x ?? 0) > width / 2, `two pages at ${width}`).toBe(twoPages);
    expect((left?.x ?? width) < width / 2).toBe(true);
    const wider = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(wider, `sideways scrolling at ${width}`).toBeLessThanOrEqual(0);
  }
});

test('a page turns between sections, but not with reduced motion', async ({ page }, info) => {
  test.skip(info.project.name !== 'mac', 'only the open book has pages to turn');
  await signInToNewAccount(page, info, 'turn');
  const go = (name: string) =>
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).click();
  // Stop the page halfway, so the test does not depend on speed.
  await page.addStyleTag({
    content: '[data-turn] { animation-play-state: paused !important; animation-delay: -200ms !important }',
  });
  await go('Wallet');
  await expect(page.locator('[data-turn="forward"]')).toBeVisible();
  await go('Today');
  await expect(page.locator('[data-turn="back"]')).toBeVisible();

  // Once it has turned, it is gone.
  await page.addStyleTag({ content: '[data-turn] { animation-play-state: running !important }' });
  await expect(page.locator('[data-turn]')).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go('Growth');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Look back without keeping score');
  await expect(page.locator('[data-turn]')).toBeHidden();
});
