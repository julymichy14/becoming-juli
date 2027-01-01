import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { addHabit, expectAccessible, signInToNewAccount } from './helpers';
import { addPastWeek, mondayAgo } from './localSupabase';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });
test.describe.configure({ timeout: 60_000 });

test('looking back by month, year and habit, also after a habit is deleted', async ({ page }, info) => {
  const email = await signInToNewAccount(page, info, 'herbarium');
  await addHabit(page, 'Read');
  await addPastWeek(email, 'Read', 6, 7, 5);
  const monday = mondayAgo(6);
  const year = monday.slice(0, 4);

  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Mark done: Read' }).click();
  await expect(page.getByRole('status')).toHaveText('1 of 1 done');
  await page.goto('./#/growth');
  await expect(page.getByRole('link', { name: /^Milestones Your/ })).toBeVisible();
  await expect(page.getByText(/^Bloomed (once|\d+ times)$/)).toBeVisible();
  await expectAccessible(page);

  const menu = page.getByRole('navigation', { name: 'Pages in this tab' });
  await menu.getByRole('link', { name: 'Statistics' }).click();
  await page.getByRole('link', { name: /^Back: 20\d\d in bloom$/ }).click();
  await expect(menu.getByRole('link', { name: 'Year' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: 'Back: Growth' }).click();
  await expect(page.getByRole('heading', { name: 'Look back without keeping score' })).toBeVisible();
  await menu.getByRole('link', { name: 'Milestones' }).click();
  await expect(page.getByText('Your first bloom')).toBeVisible();
  await expect(page.getByText('6 so far.')).toBeVisible();
  await expectAccessible(page);

  await page.goto(`./#/growth/month/${monday.slice(0, 7)}`);
  await page.getByRole('button', { name: new RegExp(`^${Number(monday.slice(8))}, Monday.*, 1 bloom$`) }).click();
  await expect(page.getByText('Read bloomed.')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Read' }).click();
  await expect(page.getByText('5 of 7')).toBeVisible();
  await expect(page.getByText('6 blooms')).toBeVisible();
  await expectAccessible(page);

  await addPastWeek(email, 'Read', 7, 7, 1);
  const before = mondayAgo(7);
  await page.goto(`./#/growth/year/${before.slice(0, 4)}/statistics`);
  if (before.slice(0, 4) === year) {
    await expect(page.getByText('5 of 7 habits, 71%').first()).toBeVisible();
    await expect(page.getByText('1 of 7 habits, 14%').first()).toBeVisible();
  }
  await expect(page.getByText('Longest streak')).toBeVisible();
  await expectAccessible(page);

  await page.goto('./#/habits');
  await page.getByRole('link', { name: 'Read' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: /forever/ }).click();
  await expect(page.getByText('Nothing is chosen for you.')).toBeVisible();

  await page.goto(`./#/growth/year/${year}`);
  await expect(page.getByText(/\d blooms, grown by you/)).toBeVisible();
  await expectAccessible(page);
  if (info.project.name === 'mac') {
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Save as a picture' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe(`bouquet-${year}.png`);
    expect((await readFile(await file.path())).length).toBeGreaterThan(20_000);
  }
});
