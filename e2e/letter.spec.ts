import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { addHabit, expectAccessible, signInToNewAccount } from './helpers';
import { addPastWeek, mondayAgo } from './localSupabase';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });
test.describe.configure({ timeout: 60_000 });

test('a past week becomes a letter that outlives its habits', async ({ page }, info) => {
  const email = await signInToNewAccount(page, info, 'letter');
  await page.goto('./#/growth');
  await expect(page.getByText('Your first Sunday Letter opens')).toBeVisible();
  await expectAccessible(page);

  await addHabit(page, 'Read');
  await addHabit(page, 'Draw');
  await addPastWeek(email, 'Read', 2, 7, 7);
  await addPastWeek(email, 'Draw', 2, 5, 2);
  await addPastWeek(email, 'Read', 3, 7, 4);

  await page.goto('./#/growth');
  await page.reload();
  const cards = page.getByRole('list').filter({ hasText: 'blooms' }).getByRole('link');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('9 blooms');
  await expectAccessible(page);

  await cards.first().click();
  await expect(page).toHaveURL(new RegExp(`/growth/${mondayAgo(2)}$`));
  await expect(page.getByText('This week, 9 of your 12 planned habits came into bloom.')).toContainText(
    'it was 4 of 7',
  );
  await expect(page.getByText('Read bloomed every time it was planned.')).toBeVisible();
  await expect(page.getByText('Draw bloomed 2 of 5 times.')).toBeVisible();
  await expectAccessible(page);

  // Deleting a habit leaves the letter as it was
  await page.goto('./#/habits');
  await page.getByRole('link', { name: 'Draw' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: /forever/ }).click();
  await expect(page.getByRole('link', { name: 'Add a habit' })).toBeVisible(); // back on Habits, so it is deleted
  await expect(page.getByRole('link', { name: 'Draw' })).toHaveCount(0);
  await page.goto(`./#/growth/${mondayAgo(2)}`);
  await expect(page.getByText('This week, 9 of your 12 planned habits came into bloom.')).toBeVisible();
  await expect(page.getByText('2 of 5', { exact: true })).toBeVisible();
});

test('the bouquet can be saved as a picture', async ({ page }, info) => {
  test.skip(info.project.name !== 'mac', 'a phone opens its share sheet, which a test cannot see');
  const email = await signInToNewAccount(page, info, 'picture');
  await addHabit(page, 'Read');
  await addPastWeek(email, 'Read', 2, 7, 5);
  await page.goto(`./#/growth/${mondayAgo(2)}`);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Save as a picture' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe(`bouquet-${mondayAgo(2)}.png`);
  const picture = await readFile(await download.path());
  expect(picture.subarray(1, 4).toString()).toBe('PNG');
  expect([picture.readUInt32BE(16), picture.readUInt32BE(20)]).toEqual([1080, 1350]);
});

test('on Sunday evening, Today leads to the letter', async ({ page }, info) => {
  await signInToNewAccount(page, info, 'sunday');
  await page.goto('./#/today');
  await expect(page.getByRole('link', { name: /^Take a break/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Your Sunday Letter/ })).toHaveCount(0);

  // The database decides when a letter opens, so pretend that it just did.
  const letter = { week: mondayAgo(0), can_change: true, days: 1, minutes_earned: 10, minutes_spent: 0, habits: [] };
  await page.route('**/rpc/letters', (route) => route.fulfill({ json: [letter] }));
  await page.reload();
  await page.getByRole('link', { name: /^Your Sunday Letter/ }).click();
  await expect(page.getByText('This week can still grow until midnight.')).toBeVisible();
  await expect(page.getByText('Nothing was planned this week')).toBeVisible();
  await expectAccessible(page);
});
