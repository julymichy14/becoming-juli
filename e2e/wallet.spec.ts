import { expect, test } from '@playwright/test';
import { addHabit, expectAccessible, signIn, signInToNewAccount } from './helpers';
import { endSessionIn } from './localSupabase';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });
test.describe.configure({ timeout: 60_000 });

let email: string;
test.beforeEach(async ({ page }, info) => {
  email = await signInToNewAccount(page, info, 'wallet');
  await addHabit(page, 'Read');
});

test('finishing a habit earns minutes, and a session spends them', async ({ page, browser }) => {
  await page.goto('./#/wallet');
  await expect(page.getByText('0 min', { exact: true })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Today’s habits' }).click();
  await page.getByRole('button', { name: 'Mark done: Read' }).click();
  await expect(page.getByRole('status')).toHaveText('1 of 1 done');

  await page.goto('./#/wallet');
  await expect(page.getByRole('definition').first()).toHaveText('10 min');
  await page.getByRole('button', { name: '5 min', exact: true }).click();
  await expect(page.getByLabel('Minutes', { exact: true })).toHaveValue('5');
  await expectAccessible(page);
  await page.getByLabel('Minutes', { exact: true }).fill('6');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Choose at least one app.');
  await page.getByLabel('TikTok').check();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByText('For TikTok.')).toBeVisible();
  await expect(page.getByRole('timer')).toHaveText(/^(6:00|5:5\d)$/);
  await expect(page.getByText('6 of 60 min')).toBeVisible();
  await expectAccessible(page);

  // Minutes that are spent cannot be taken back
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Undo: Read' }).click();
  await expect(page.getByRole('alert')).toContainText('already spent');

  // Another device ends it, and this one notices
  await page.goto('./#/wallet');
  const other = await (await browser.newContext()).newPage();
  await signIn(other, email);
  await other.goto('./#/wallet');
  await other.getByRole('button', { name: 'End now' }).click();
  await expect(other.getByRole('definition').first()).toHaveText('9 min');
  await other.close();
  await expect(page.getByRole('definition').first()).toHaveText('9 min', { timeout: 10_000 });
  await expect(page.getByText('Social media, ended early')).toBeVisible();
});

test('a session that runs out gives the form back', async ({ page }) => {
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Mark done: Read' }).click();
  await expect(page.getByRole('status')).toHaveText('1 of 1 done');
  await page.goto('./#/wallet');
  await page.getByLabel('Instagram').check();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await endSessionIn(email, 4);
  await page.reload();
  await expect(page.getByRole('timer')).toHaveText(/^0:0[1-4]$/);
  await expect(page.getByRole('link', { name: 'Today’s habits' })).toBeVisible({ timeout: 10_000 });
});

test('every session waits for required habits, and creating needs a purpose and an app', async ({ page }) => {
  await addHabit(page, 'Draw');
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Mark done: Read' }).click();
  await expect(page.getByRole('status')).toHaveText('1 of 2 done');
  await page.goto('./#/wallet');
  await expect(page.getByText('1 to go.')).toBeVisible();
  await expect(page.getByText('10 min', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toHaveCount(0);
  await expectAccessible(page);
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Mark done: Draw' }).click();
  await expect(page.getByRole('status')).toHaveText('2 of 2 done');

  await page.goto('./#/wallet');
  await page.getByLabel('Creating something').check();
  await page.getByRole('textbox', { name: 'What you want to make' }).fill('A reel about my garden');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Choose at least one app.');
  await expectAccessible(page);
  await page.getByLabel('Instagram').check();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A reel about my garden');
  await expect(page.getByText('For Instagram.')).toBeVisible();
  await expectAccessible(page);
});

test('the daily limit can be changed, and is kept', async ({ page }) => {
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Mark done: Read' }).click();
  await expect(page.getByRole('status')).toHaveText('1 of 1 done');
  await page.goto('./#/settings');
  await page.getByLabel('Most minutes in a day').fill('4');
  await page.getByRole('button', { name: 'Save limits' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await expectAccessible(page);
  await page.goto('./#/wallet');
  await expect(page.getByText('Up to 4 right now.')).toBeVisible();
});

test('a start whose reply was lost never blocks the next one', async ({ page }) => {
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Mark done: Read' }).click();
  await expect(page.getByRole('status')).toHaveText('1 of 1 done');
  await page.goto('./#/wallet');
  await page.getByLabel('Minutes', { exact: true }).fill('3');
  await page.getByLabel('Instagram').check();
  // The database hears us, but we hear nothing back, and it is over before we look again
  await page.route('**/rest/v1/**', async (route) => {
    if (route.request().url().includes('start_session')) {
      await route.fetch();
      await endSessionIn(email, 1);
    }
    await route.abort();
  });
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Check your connection');
  await page.waitForTimeout(1500);
  await page.unroute('**/rest/v1/**');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('that session is over');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('timer')).toBeVisible();
});
