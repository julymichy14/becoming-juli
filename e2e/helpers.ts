import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { createAccount, password } from './localSupabase';

export async function signIn(page: Page, email: string) {
  await page.goto('./#/habits');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('link', { name: 'Add a habit' })).toBeVisible();
}

/** Each test gets its own empty account, so tests never see each other's habits. */
export async function signInToNewAccount(page: Page, info: TestInfo, group: string) {
  const email = `${group}-${info.project.name}-${info.line}@example.test`;
  await createAccount(email);
  await signIn(page, email);
  return email;
}

/** `finish` is one of the choices under "When you finish". */
export async function addHabit(page: Page, name: string, finish = 'Mark it done') {
  await page.goto('./#/habits/new');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel(finish).check();
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByRole('link', { name })).toBeVisible();
}

export async function expectAccessible(page: Page) {
  // Wait for the plant's color to settle, or its fading colors are measured halfway.
  // The animals in the garden never stop walking, so only wait for what has an end
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished),
    ),
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const size = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 568 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  if (size) await page.setViewportSize(size);
}
