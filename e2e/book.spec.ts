import { expect, test } from '@playwright/test';

// A long form is enough to need several pages
const address = './#/habits/new';

test('on a computer the book fits the window, and its pages turn', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto(address);
  const name = page.getByLabel('Name', { exact: true });
  const save = page.getByRole('button', { name: 'Add habit' });
  const number = page.getByText(/^\d of \d$/);
  const next = page.getByRole('button', { name: 'Next page' });
  await expect(number).toHaveText(/^1 of/);
  await expect(name).toBeInViewport();
  await expect(save).toBeAttached();
  await expect(save).not.toBeInViewport();
  const grows = () => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(await grows()).toBe(0);

  await next.click();
  await expect(number).toHaveText(/^2 of/);
  await expect(name).not.toBeInViewport();
  // A group is never cut when it fits on one page
  for (const flower of ['Rose', 'Fern'])
    await expect(page.getByText(flower, { exact: true })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('ArrowLeft');
  await expect(number).toHaveText(/^1 of/);

  // The page scrolls a little first. One swipe on a trackpad is many events, and turns one page
  await name.hover();
  if (isMobile)
    await next.click(); // no trackpad there
  else {
    const swipe = async () => {
      for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 120);
      await page.waitForTimeout(400); // the swipe is over
    };
    await swipe();
    await expect(number).toHaveText(/^1 of/);
    await expect(name).not.toBeInViewport();
    await swipe();
  }
  await expect(number).toHaveText(/^2 of/);

  // A field on another page brings its page along, also for the Tab key
  await name.focus();
  await expect(number).toHaveText(/^1 of/);
  await page.keyboard.press('ArrowRight'); // belongs to the field while typing
  await expect(number).toHaveText(/^1 of/);
  await save.focus();
  await expect(save).toBeInViewport({ ratio: 1 });
  await expect(next).toBeHidden(); // the last page
  expect(await grows()).toBe(0);
});

test('on a phone, and in a very low window, everything scrolls as before', async ({ page }) => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 1280, height: 500 },
  ]) {
    await page.setViewportSize(size);
    await page.goto(address);
    await expect(page.getByLabel('Name', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next page' })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true);
  }
});
