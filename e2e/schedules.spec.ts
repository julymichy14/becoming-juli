import { expect, test } from '@playwright/test';
import { addHabit, expectAccessible, signInToNewAccount } from './helpers';
import { makeIt } from './localSupabase';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });
test.describe.configure({ timeout: 60_000 });

test('a habit can come back by month, by year, every few weeks, or only for a while', async ({ page }, info) => {
  const today = await makeIt(await signInToNewAccount(page, info, 'plan'), 'noon');
  const row = (name: string) => page.getByRole('link', { name: new RegExp(`^${name}`) });

  // The review comes filled in
  await page.goto('./#/habits');
  await row('Monthly Review').click();
  await expect(page.getByLabel('It comes back')).toHaveValue('monthly');
  await expect(page.getByLabel('Which one')).toHaveValue('1');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(row('Monthly Review')).toContainText('First Monday of the month · Next: ');
  await expectAccessible(page);

  // And it can be changed to a date
  await row('Monthly Review').click();
  await page.getByLabel(/^On a date/).check();
  await page.getByLabel('Date', { exact: true }).fill(String(Number(today.slice(8))));
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(row('Monthly Review')).toContainText('of the month · Next: ');
  await row('Monthly Review').click();
  await expect(page.getByLabel(/^On a date/)).toBeChecked();

  await page.goto('./#/habits/new');
  await page.getByLabel('Name').fill('Birthday letter');
  await page.getByLabel('It comes back').selectOption('yearly');
  await page.getByLabel('Month', { exact: true }).selectOption('March');
  await page.getByLabel('Date', { exact: true }).fill('4');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(row('Birthday letter')).toContainText('Every March 4 · Next: Mar 4, ');

  await page.goto('./#/habits/new');
  await page.getByLabel('Name').fill('Water the cactus');
  await page.getByLabel('It comes back').selectOption('every');
  await page.getByLabel('Counting from').fill('2099-01-05');
  await page.getByLabel(/^Only for a while/).check();
  await page.getByLabel('Last day').fill('2099-01-01');
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByRole('alert')).toHaveText('The last day is before the first one.');
  await expectAccessible(page);
  await page.getByLabel('Counting from').fill(today);
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(row('Water the cactus')).toContainText('Every 2 weeks until Jan 1, 2099 · Next: ');

  // Today has what is planned for today, and nothing else
  await addHabit(page, 'Read');
  await page.goto('./#/today');
  for (const name of ['Read', 'Water the cactus', 'Monthly Review'])
    await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Birthday letter' })).toHaveCount(0);
});
