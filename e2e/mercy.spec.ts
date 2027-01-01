import { expect, test } from '@playwright/test';
import { addHabit, expectAccessible, signInToNewAccount } from './helpers';
import { askGate, makeIt } from './localSupabase';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });
test.describe.configure({ timeout: 60_000 });

test('from 23:00 to midnight every app opens', async ({ page }, info) => {
  const email = await signInToNewAccount(page, info, 'mercy');
  await makeIt(email, 'evening'); // also begins My Year in Color
  await addHabit(page, 'Read');
  await page.goto('./#/connect');
  await page.getByRole('button', { name: 'Start the setup' }).click();
  const token = (await page.getByText(/^[0-9a-f]{64}$/).innerText()).trim();
  expect((await askGate(token, 'whatsapp')).page).toContain('needs=color');
  await page.goto('./#/today');
  await expect(page.getByText('Everything waits until you do this')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mercy hour' })).toHaveCount(0);

  await makeIt(email, 'mercy');
  const open = await askGate(token, 'whatsapp');
  expect(open.answer).toBe('allow');
  expect(Date.parse(open.remind_at ?? '') - Date.now()).toBeLessThanOrEqual(3_600_000); // midnight
  await askGate(token, 'reminded');
  expect(await askGate(token, 'instagram')).toEqual({ answer: 'allow' });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mercy hour' })).toBeVisible();
  await expectAccessible(page);
  await page.goto('./#/gate?mercy=over');
  await expect(page.getByRole('heading', { name: 'The mercy hour is over' })).toBeVisible();
  await expectAccessible(page);
  await page.goto('./#/wallet');
  await expect(page.getByRole('heading', { name: 'Mercy hour' })).toBeVisible();
  await expectAccessible(page);
});
