import { expect, test } from '@playwright/test';
import { addHabit, expectAccessible, signInToNewAccount } from './helpers';
import { askGate, makeIt } from './localSupabase';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });
test.describe.configure({ timeout: 90_000 });

test('a morning brief holds apps and habits until the day has its priorities', async ({ page }, info) => {
  const email = await signInToNewAccount(page, info, 'brief');
  await makeIt(email, 'noon');
  await addHabit(page, 'Time with God');
  await addHabit(page, 'Walk');

  // The form comes filled in, and only the walk is added to what waits
  await page.getByRole('link', { name: /^Morning Brief/ }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Morning Brief');
  await page.getByLabel('Walk').check();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByText(/Holds from 00:00/)).toBeVisible();

  await page.goto('./#/connect');
  await page.getByRole('button', { name: 'Start the setup' }).click();
  const token = (await page.getByText(/^[0-9a-f]{64}$/).innerText()).trim();
  const held = (await askGate(token, 'snapchat')).page ?? '';
  expect(held).toMatch(/app=snapchat&needs=hold&why=[0-9a-f]{64}$/);
  await page.goto(`./${new URL(held).hash}`);
  await expect(page.getByRole('heading', { name: 'Snapchat can wait a moment' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveText(['Morning Brief']);

  await page.goto('./#/today');
  await expect(page.getByText('After Morning Brief')).toBeVisible();
  await expect(page.getByText('Instagram, TikTok, Pinterest, YouTube and Snapchat wait for this')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark done: Walk' })).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Mark done: Time with God' }).click();
  await page.getByRole('button', { name: 'Plan the day: Morning Brief' }).click();

  await expect(page.getByText('Write at least one priority to finish Morning Brief.')).toBeVisible();
  for (const words of ['Edit the reel', 'Study']) {
    await page.getByLabel('Add a priority').fill(words);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByRole('checkbox', { name: words })).toBeVisible();
  }
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Finish Morning Brief' }).click();
  await expect(page.getByRole('button', { name: 'Finish Morning Brief' })).toHaveCount(0);
  expect((await askGate(token, 'instagram')).page).not.toContain('hold');

  // The pause page says how many, never which
  await page.goto('./#/gate?session=over');
  await expect(page.getByText('2 of 2 priorities still open.')).toBeVisible();
  await expect(page.getByText('Edit the reel')).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('link', { name: 'See my agenda' }).click();
  await page.getByRole('checkbox', { name: 'Edit the reel' }).check();
  await expect(page.locator('s', { hasText: 'Edit the reel' })).toBeVisible();

  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Mark done: Walk' }).click();
  await expect(page.getByRole('status')).toHaveText('3 of 3 done');
  await page.goto('./#/wallet');
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Study' })).toBeVisible();
});

test('an evening debrief holds everything, and moves what is open to tomorrow', async ({ page }, info) => {
  const email = await signInToNewAccount(page, info, 'brief');
  await makeIt(email, 'noon');
  await addHabit(page, 'Read');
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Mark done: Read' }).click();
  await expect(page.getByRole('status')).toHaveText('1 of 1 done');

  await page.goto('./#/habits/new?start=evening');
  await page.getByLabel(/My minutes wait too/).check();
  await page.getByLabel('From this time of day').fill('11:00');
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByText(/Holds from 11:00/)).toBeVisible();
  await page.goto('./#/wallet');
  await expect(page.getByRole('definition').first()).toHaveText('0 min');
  await expect(page.getByRole('link', { name: /^Evening Debrief first/ })).toBeVisible();

  // Notes save themselves, also when you leave at once
  await page.goto('./#/day');
  await page.getByLabel('Add a priority').fill('Study');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Study' })).toBeVisible();
  await page.getByLabel(/What you did/).fill('Filmed two reels');
  await page.getByRole('link', { name: /^Look back on today/ }).click();
  await expect(page.getByText('Filmed two reels')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Finish Evening Debrief' }).click();
  await expect(page.getByRole('alert')).toHaveText('Write a few words first.');
  await page.getByLabel(/What did you get done/).fill('A good day');
  await page.getByRole('button', { name: 'Finish Evening Debrief' }).click();
  await expect(page.getByRole('status')).toHaveText('2 of 2 done');
  await page.goto('./#/wallet');
  await expect(page.getByRole('definition').first()).not.toHaveText('0 min');

  // The sheet is still here after opening the app again
  await page.goto('./#/day');
  await page.reload();
  await expect(page.getByLabel(/What you did/)).toHaveValue('Filmed two reels');
});

test('priorities come from Claude by paste, and notes only go along when you say so', async ({ page }, info) => {
  // The test browsers differ in who may use the clipboard, so this one only remembers what was copied
  await page.addInitScript(() => {
    const copied = { writeText: (text: string) => Promise.resolve(void (document.title = text)) };
    Object.defineProperty(navigator, 'clipboard', { value: copied });
  });
  const email = await signInToNewAccount(page, info, 'claude');
  await makeIt(email, 'noon');
  await page.goto('./#/day');
  await page.getByText('Prepare it with Claude').click();
  await page.getByRole('button', { name: 'Copy the message' }).click();
  await expect(page.getByText('Copied. Paste it in Claude.')).toBeVisible();
  expect(await page.title()).toContain('morning brief');
  await expect(page.getByRole('link', { name: 'Open Claude' })).toHaveAttribute('href', 'https://claude.ai/new');

  await page.getByLabel(/^Paste from Claude/).fill('1. **Study**\n2. Edit the reel\n3. Not today');
  await page.getByRole('checkbox', { name: 'Not today' }).uncheck();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Add 2 to my day' }).click();
  await expect(page.getByLabel(/^Paste from Claude/)).toHaveValue('');
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await page.getByRole('checkbox', { name: 'Study' }).check();
  await expect(page.locator('s', { hasText: 'Study' })).toBeVisible();

  await page.getByLabel(/^Paste from Claude/).fill('abcdefghi'.split('').join('\n'));
  await page.getByRole('button', { name: 'Add 9 to my day' }).click();
  await expect(page.getByRole('alert')).toHaveText('A day has room for 10 priorities. Choose 8 or fewer.');
  await page.getByLabel(/^Paste from Claude/).fill('');

  await page.getByLabel(/What you did/).fill('A private thought');
  await page.getByRole('link', { name: /^Look back on today/ }).click();
  await page.getByText('Talk it through with Claude').click();
  const copy = page.getByRole('button', { name: 'Copy the message' });
  await copy.click();
  await expect.poll(() => page.title()).toContain('Done today: - Study');
  expect(await page.title()).not.toContain('A private thought');
  await page.getByLabel('Include my notes of the day').check();
  await expect(page.getByText('Copied. Paste it in Claude.')).toHaveCount(0); // that was the message from before
  await expectAccessible(page);
  await copy.click();
  await expect.poll(() => page.title()).toContain('A private thought');
});

test('priorities written quickly are all kept, and words that were not saved come back', async ({ page }, info) => {
  await signInToNewAccount(page, info, 'quick');
  await page.goto('./#/day');
  const field = page.getByLabel('Add a priority');
  const add = page.getByRole('button', { name: 'Add', exact: true });
  await page.route('**/rpc/add_priority', async (route) => {
    await new Promise((done) => setTimeout(done, 1000)); // a slow connection
    await route.continue();
  });
  for (const words of ['Edit the reel', 'Study']) {
    await field.fill(words);
    await add.click();
  }
  await field.fill('Call home');
  await expect(page.getByRole('checkbox', { name: 'Edit the reel' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Study' })).toBeVisible();
  await expect(field).toHaveValue('Call home');

  await page.unroute('**/rpc/add_priority');
  await page.route('**/rpc/add_priority', (route) => route.abort());
  await add.click();
  await expect(page.getByRole('alert')).toContainText('“Call home”');
  await expect(field).toHaveValue('Call home');
});
