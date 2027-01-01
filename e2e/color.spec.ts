import { expect, test } from '@playwright/test';
import { addHabit, expectAccessible, signInToNewAccount } from './helpers';
import { askGate, makeIt } from './localSupabase';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });
test.describe.configure({ timeout: 60_000 });

test('from 21:00 everything waits until the day has its color', async ({ page }, info) => {
  const email = await signInToNewAccount(page, info, 'color');
  await makeIt(email, 'noon');
  await addHabit(page, 'Read');
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Mark done: Read' }).click();
  await expect(page.getByRole('status')).toHaveText('1 of 1 done');

  await page.getByRole('link', { name: 'My Year in Color' }).click();
  await page.getByRole('button', { name: 'Start my year' }).click();
  await expect(page.getByText(/The next one opens at 21:00/)).toBeVisible();
  await expectAccessible(page);

  await page.goto('./#/connect');
  await page.getByRole('button', { name: 'Start the setup' }).click();
  const token = (await page.getByText(/^[0-9a-f]{64}$/).innerText()).trim();
  expect(await askGate(token, 'evening')).toEqual({ answer: 'allow' });

  const day = await makeIt(email, 'evening');
  expect((await askGate(token, 'whatsapp')).page).toMatch(/needs=color$/);
  expect((await askGate(token, 'evening')).page).toMatch(/gate\?needs=color$/);
  await page.goto('./#/wallet');
  await page.reload();
  await expect(page.getByRole('definition').first()).toHaveText('0 min');
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toHaveCount(0);
  await expectAccessible(page);
  await page.goto('./#/today');
  await expect(page.getByText('Everything waits until you do this')).toBeVisible();
  await expectAccessible(page);

  await page.goto('./#/gate?needs=color');
  await page.getByRole('link', { name: 'Color the day' }).click();
  // The test always comes first, and only then the colors
  await expect(page.getByText('0 of 12 answered')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save the color' })).toHaveCount(0);
  await expectAccessible(page);
  const say = (sentence: string, answer: string) =>
    page.getByRole('group', { name: sentence }).getByLabel(answer, { exact: true }).check();
  for (const group of await page.locator('fieldset').all()) await group.getByLabel('Not at all').check();
  await expect(page.getByRole('heading', { name: 'Nothing stood out' })).toBeVisible();
  await page.getByRole('button', { name: 'Save the color' }).click();
  await expect(page.getByRole('alert')).toHaveText('Choose a color first.');
  await say('My body needed rest.', 'A lot');
  await expect(page.getByRole('radio', { name: 'Tired' })).toBeChecked();
  await say('I did things without hurry.', 'A lot');
  await expect(page.getByRole('heading', { name: 'Calm and Tired were equally strong' })).toBeVisible();
  await say('My mind was quiet.', 'Quite a bit');
  await expect(page.getByRole('heading', { name: 'The day sounds most like Calm' })).toBeVisible();
  await expect(page.getByText('5 of 6')).toBeVisible();
  await page.getByRole('radio', { name: 'Tired' }).check(); // you decide
  await say('I felt cared for.', 'A little');
  await expect(page.getByRole('radio', { name: 'Tired' })).toBeChecked();
  await page.getByRole('radio', { name: 'Calm' }).check();
  await page.getByRole('button', { name: 'Save the color' }).click();
  await expect(page.getByRole('alert')).toHaveText('Write a few words first.');
  await expectAccessible(page);
  await page.getByLabel('A few words about the day').fill('Tea and a long walk');
  await page.getByRole('button', { name: 'Save the color' }).click();
  await expect(page.getByRole('alert')).toHaveText('Write one thing you are grateful for.');
  await page.getByLabel('One thing I am grateful for').fill('My sister called');
  await page.getByRole('button', { name: 'Save the color' }).click();
  await expect(page.getByText(/has its color. The next one opens at 21:00/)).toBeVisible();
  await expect(page.getByText('Tea and a long walk')).toBeVisible();
  await expect(page.getByRole('img', { name: /Calm: 1 day/ })).toBeVisible();
  await expectAccessible(page);

  // Changing it does not ask the test again
  await page.getByRole('button', { name: /^Change/ }).click();
  await expect(page.getByLabel('One thing I am grateful for')).toHaveValue('My sister called');
  await expect(page.getByText('0 of 12 answered')).toHaveCount(0);

  await page.goto('./#/growth/month/' + day.slice(0, 7));
  await expect(page.getByText('1 thing this month.')).toBeVisible();
  await expect(page.getByText('My sister called')).toBeVisible();
  await expectAccessible(page);
  await page.goto('./#/growth/year/' + day.slice(0, 4));
  await expect(page.getByText('1 thing this year.')).toBeVisible();
  await expectAccessible(page);

  await page.goto('./#/today');
  await expect(page.getByText('Done · Calm')).toBeVisible();
  await page.goto('./#/wallet');
  await expect(page.getByRole('definition').first()).toHaveText('10 min');
  expect(await askGate(token, 'evening')).toEqual({ answer: 'allow' });
});
