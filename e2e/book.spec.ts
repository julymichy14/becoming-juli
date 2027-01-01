import { expect, test } from '@playwright/test';

const address = './#/habits/new'; // a long form

test('on a computer the book fits the window, and only the right page scrolls', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto(address);
  const heading = page.getByRole('heading', { level: 1 });
  const name = page.getByLabel('Name', { exact: true });
  const save = page.getByRole('button', { name: 'Add habit' });
  await expect(name).toBeInViewport();
  await expect(save).not.toBeInViewport();
  const grows = () => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(await grows()).toBe(0);

  await page.keyboard.press('PageDown');
  await expect(name).not.toBeInViewport();
  await expect(heading).toBeInViewport();
  await page.keyboard.press('PageUp');
  await expect(name).toBeInViewport();

  // The trackpad scrolls it from both pages
  if (!isMobile) {
    for (const place of [name, heading]) {
      await place.hover();
      await page.mouse.wheel(0, 600);
      await expect(name).not.toBeInViewport();
      await page.mouse.move(1000, 400);
      await page.mouse.wheel(0, -2000);
      await expect(name).toBeInViewport();
    }
  }

  await save.focus();
  await expect(save).toBeInViewport({ ratio: 1 });
  await expect(heading).toBeInViewport();
  expect(await grows()).toBe(0);

  // Another page starts at its top
  await page.goto('./#/settings');
  await expect(page.getByRole('link', { name: /^Your apps What/ })).toBeInViewport({ ratio: 1 });
});

test('on a phone, and in a very low window, everything scrolls as before', async ({ page }) => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 1280, height: 500 },
  ]) {
    await page.setViewportSize(size);
    await page.goto(address);
    await expect(page.getByLabel('Name', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true);
  }
});
