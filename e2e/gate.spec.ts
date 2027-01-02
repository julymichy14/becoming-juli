import { expect, test } from '@playwright/test';
import { addHabit, expectAccessible, signInToNewAccount } from './helpers';
import { askGate, endSessionIn, makeIt } from './localSupabase';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });
test.describe.configure({ timeout: 60_000 });

test('from a locked app to an open one, as the shortcut sees it', async ({ page, browser }, info) => {
  const email = await signInToNewAccount(page, info, 'gate');
  await makeIt(email, 'noon'); // in the mercy hour everything would be open
  await addHabit(page, 'Read');
  await addHabit(page, 'Devotional');

  // WhatsApp asks for one habit
  await page.goto('./#/settings');
  await page.getByRole('link', { name: /^Your apps What/ }).click();
  await expectAccessible(page);
  const menu = await page.getByLabel('WhatsApp opens after').boundingBox();
  expect(menu?.height).toBeGreaterThanOrEqual(44); // easy to tap
  await page.getByLabel('WhatsApp opens after').selectOption('Only habits I choose');
  await page.getByRole('button', { name: 'Save for WhatsApp' }).click();
  await expect(page.getByRole('alert')).toHaveText('Choose at least one habit.');
  await page.getByLabel('Devotional').check();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Save for WhatsApp' }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0); // it stays until the rule is saved
  await page.reload();
  await expect(page.getByLabel('Devotional')).toBeChecked();

  // Connect
  await page.getByRole('link', { name: 'Connect your iPhone' }).click();
  await page.getByRole('button', { name: 'Start the setup' }).click();
  await expect(page.getByText('Has not asked yet')).toBeVisible();
  await expectAccessible(page);
  const token = (await page.getByText(/^[0-9a-f]{64}$/).innerText()).trim();

  const locked = await askGate(token, 'instagram');
  expect(locked.answer).toBe('redirect');
  const whatsapp = await askGate(token, 'whatsapp');
  expect(whatsapp.answer).toBe('redirect');
  await page.reload();
  await expect(page.getByText(/^Last asked/)).toBeVisible();
  await expect(page.getByText(token)).toHaveCount(0); // shown only once

  // The pause page, in a browser that is signed out
  const safari = await (await browser.newContext()).newPage();
  const open = (url = '') => safari.goto(`./${new URL(url).hash}`);
  await open(locked.page);
  await expect(safari.getByText('Today’s required habits come first.')).toBeVisible();
  await expect(safari.getByRole('listitem')).toHaveText(['Devotional', 'Read']); // named, also signed out
  await expectAccessible(safari);
  await expect(safari.getByRole('button')).toHaveCount(0);
  await open(whatsapp.page);
  await expect(safari.getByText('The habit you chose for WhatsApp comes first.')).toBeVisible();
  await expect(safari.getByRole('listitem')).toHaveText(['Devotional']);
  await expectAccessible(safari);
  await safari.getByRole('button', { name: 'Open WhatsApp for 5 minutes anyway' }).click();
  await expect(safari.getByRole('status')).toContainText('WhatsApp is open for 5 minutes');
  await expectAccessible(safari);
  expect((await askGate(token, 'whatsapp')).answer).toBe('allow');
  await safari.reload();
  await safari.getByRole('button', { name: 'Open WhatsApp for 5 minutes anyway' }).click();
  await expect(safari.getByRole('alert')).toContainText('already used');

  // Habits done, then a session
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Mark done: Read' }).click();
  await page.getByRole('button', { name: 'Mark done: Devotional' }).click();
  await expect(page.getByRole('status')).toHaveText('2 of 2 done');
  const needsSession = await askGate(token, 'instagram');
  await open(needsSession.page);
  await expect(safari.getByRole('link', { name: 'Open the wallet' })).toBeVisible();
  await page.goto('./#/wallet');
  await page.getByLabel('Instagram').check();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  const opened = await askGate(token, 'instagram');
  expect((await askGate(token, 'reminded')).answer).toBe('allow');
  expect((await askGate(token, 'instagram')).remind_at).toBeUndefined();
  expect(opened.answer).toBe('allow');
  expect(Date.parse(opened.remind_at ?? '')).toBeGreaterThan(Date.now());
  const other = await askGate(token, 'tiktok'); // not chosen
  await open(other.page);
  await expect(safari.getByText('Your session is for other apps.')).toBeVisible();
  await expectAccessible(safari);
  await safari.close();

  // Removing the connection
  await endSessionIn(email, 1);
  await page.goto('./#/connect');
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText(/^Last asked/)).toHaveCount(0);
  expect((await askGate(token, 'instagram')).problem).toBe('unknown token');

  // Removing one you just made also takes its token off the page
  await page.getByRole('button', { name: 'Start the setup' }).click();
  await expect(page.getByText(/^[0-9a-f]{64}$/)).toBeVisible();
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: 'Start the setup' })).toBeVisible();
  await expect(page.getByText(/^[0-9a-f]{64}$/)).toHaveCount(0);
});
