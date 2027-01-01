import { expect, test } from '@playwright/test';
import { expectAccessible, signInToNewAccount } from './helpers';
import { askGate, makeIt } from './localSupabase';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });
test.describe.configure({ timeout: 60_000 });

test('church time holds every app, with 5 minutes of WhatsApp for something urgent', async ({ page }, info) => {
  await makeIt(await signInToNewAccount(page, info, 'church'), 'noon');
  await page.goto('./#/connect');
  await page.getByRole('button', { name: 'Start the setup' }).click();
  const token = (await page.getByText(/^[0-9a-f]{64}$/).innerText()).trim();

  await page.goto('./#/today');
  await page.getByRole('link', { name: /^Church time/ }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Start church time' }).click();
  await expect(page.getByRole('status')).toHaveText('Your apps wait until 18:00.');
  await expectAccessible(page);
  await page.getByRole('button', { name: /^Undo/ }).click();
  await page.getByRole('button', { name: 'Start church time' }).click();
  await expect(page.getByRole('status')).toHaveText('Your apps wait until 18:00.');
  await page.goto('./#/today');
  await expect(page.getByRole('link', { name: /^Church time/ })).toContainText('Your apps wait until 18:00.');

  const open = (url = '') => page.goto(`./${new URL(url).hash}`);
  await open((await askGate(token, 'instagram')).page);
  await expect(page.getByText('It is church time until 18:00. Be here for a while.')).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(0);

  const first = (await askGate(token, 'whatsapp')).page;
  const second = (await askGate(token, 'whatsapp')).page;
  await open(first);
  await page.getByRole('button', { name: 'Open WhatsApp for 5 minutes anyway' }).click();
  await expect(page.getByRole('status')).toContainText('WhatsApp is open for 5 minutes');
  await expectAccessible(page);
  expect((await askGate(token, 'whatsapp')).answer).toBe('allow');
  await open(second);
  await page.getByRole('button', { name: 'Open WhatsApp for 5 minutes anyway' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  await page.goto('./#/gate?app=whatsapp&needs=church&again=12:45');
  await expect(page.getByText(/^From 12:45 you can open WhatsApp/)).toBeVisible();
  await expectAccessible(page);
});
