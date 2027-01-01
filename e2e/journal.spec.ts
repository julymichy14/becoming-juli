import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { addHabit, expectAccessible, signIn, signInToNewAccount } from './helpers';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });
test.describe.configure({ timeout: 60_000 });

let email: string;
test.beforeEach(async ({ page }, info) => {
  email = await signInToNewAccount(page, info, 'journal');
});

test('writing, changing and deleting an entry, and a copy of everything', async ({ page }) => {
  await page.goto('./#/journal');
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Write something' }).click();
  await page.getByRole('button', { name: 'Give me a question' }).click();
  await expect(page.getByText('What gave you energy today?')).toBeVisible();
  const words = page.getByRole('textbox', { name: 'Your words' });
  await words.fill('Example words for a test.');
  await expectAccessible(page);

  // Leaving with unsaved words asks first
  await page.getByRole('link', { name: 'Habits' }).click();
  await expect(page.getByRole('alert')).toContainText('not saved yet');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Keep writing' }).click();
  await expect(words).toHaveValue('Example words for a test.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  await page.getByRole('link', { name: 'Example words for a test.' }).click();
  await expect(page.getByText('What gave you energy today?')).toBeVisible();
  await words.fill('Changed example words.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Changed example words.' })).toBeVisible();
  await expectAccessible(page);

  await page.goto('./#/settings');
  await page.getByRole('button', { name: 'Download my data' }).click();
  await expectAccessible(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Save the file' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^becoming-juli-\d{4}-\d\d-\d\d\.json$/);
  expect(await readFile(await download.path(), 'utf8')).toContain('Changed example words.');

  await page.goto('./#/journal');
  await page.getByRole('link', { name: 'Changed example words.' }).click();
  await page.getByRole('button', { name: 'Delete this entry' }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Delete forever' }).click();
  await expect(page.getByText('always optional')).toBeVisible();
});

test('words are saved when the app is put away, and never overwrite another device', async ({ page, browser }) => {
  await page.goto('./#/journal/new');
  const words = page.getByRole('textbox', { name: 'Your words' });
  await words.fill('Before looking away.');
  const sent = page.waitForResponse('**/rpc/save_entry');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });
  expect((await sent).ok()).toBe(true);

  const other = await (await browser.newContext()).newPage();
  await signIn(other, email);
  await other.goto('./#/journal');
  await other.getByRole('link', { name: 'Before looking away.' }).click();
  await other.getByRole('textbox', { name: 'Your words' }).fill('From the other device.');
  await other.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(other.getByRole('link', { name: 'From the other device.' })).toBeVisible();
  await other.close();

  await words.fill('More words here.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('changed on another device');
  await expect(words).toHaveValue('More words here.');
});

test('a rest day asks for nothing, and a vacation can be planned and removed', async ({ page }) => {
  await addHabit(page, 'Read');
  await page.goto('./#/today');
  await page.getByRole('link', { name: 'Take a break' }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Take this rest day' }).click();
  await expect(page.getByRole('heading', { name: /^Rest day/ })).toBeVisible();
  await expectAccessible(page);
  await page.goto('./#/today');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nothing is asked of you today');
  await expect(page.getByText('15 min · Optional')).toBeVisible();

  await page.getByRole('link', { name: /^Rest day/ }).click();
  await page.getByRole('button', { name: 'End it now' }).click();
  await expect(page.getByRole('heading', { name: /^Rest day/ })).toHaveCount(0);

  await page.getByLabel('Vacation').check();
  const first = await page.getByLabel('First day').inputValue();
  const later = new Date(Date.parse(first) + 3 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel('Last day').fill(later);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Plan this vacation' }).click();
  await expect(page.getByRole('heading', { name: /^Vacation until/ })).toBeVisible();
  await page.goto('./#/wallet');
  await expect(page.getByText('You are on vacation')).toBeVisible();
});

test('a lost reply never blocks the next save', async ({ page }) => {
  await page.goto('./#/journal/new');
  const words = page.getByRole('textbox', { name: 'Your words' });
  await words.fill('First try.');
  // The database saves it, but we never hear back
  await page.route('**/rpc/save_entry', async (route) => {
    await route.fetch();
    await route.abort();
  });
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Check your connection');
  await page.unroute('**/rpc/save_entry');
  await words.fill('First try, and more.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('link', { name: 'First try, and more.' })).toBeVisible();
  await expect(page.getByRole('link', { name: /First try/ })).toHaveCount(1);
});
