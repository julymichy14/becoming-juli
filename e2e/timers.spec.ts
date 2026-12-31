import { expect, test } from '@playwright/test';
import { addHabit, expectAccessible, signIn, signInToNewAccount } from './helpers';
import { endTimerIn } from './localSupabase';

test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });

let email: string;
test.beforeEach(async ({ page }, info) => {
  email = await signInToNewAccount(page, info, 'timers');
  await addHabit(page, 'Read', 'Run a focus timer');
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Start timer: Read' }).click();
  await expect(page.getByRole('timer')).toHaveText(/^(15:00|14:5\d)$/);
});

test.describe.configure({ timeout: 60_000 }); // some of these wait for real time to pass

test('a timer goes on through a reload and on another device, then finishes the habit', async ({ page, browser }) => {
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
  const paused = await page.getByRole('timer').innerText();
  await page.reload();
  await expect(page.getByRole('timer')).toHaveText(paused);

  // The second device resumes it
  const other = await (await browser.newContext()).newPage();
  await signIn(other, email);
  await other.goto('./#/today');
  await expect(other.getByRole('timer')).toHaveText(`${paused} left, paused`);
  await expectAccessible(other);
  await other.getByRole('button', { name: 'Open timer: Read' }).click();
  await other.getByRole('button', { name: 'Resume' }).click();
  // The first device notices by itself
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible({ timeout: 20_000 });
  await expect(other.getByRole('button', { name: 'Pause' })).toBeVisible();

  // It ends in front of you on one device, and was already over when the other looks again
  await endTimerIn(email, 4);
  await other.reload();
  await expect(other.getByRole('timer')).toHaveText(/^0:0[1-4]$/);
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('Read is done', { timeout: 8000 });
  await expectAccessible(other);
  await other.close();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Read is done');
  await page.getByRole('link', { name: 'Back to Today' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Everything is in bloom');
});

test('a timer that ends while the app is closed finishes the habit', async ({ page, context }) => {
  await page.close();
  await endTimerIn(email, -60);
  const reopened = await context.newPage();
  await reopened.goto('./#/today');
  await expect(reopened.getByRole('status')).toHaveText('1 of 1 done');
  await expect(reopened.getByRole('button', { name: 'Undo: Read' })).toBeVisible();
});

test('stopping asks first, and there is one timer at a time', async ({ page }) => {
  await addHabit(page, 'Draw', 'Run a focus timer');
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Start timer: Draw' }).click();
  await expect(page.getByRole('alert')).toContainText('Another timer is going');

  await page.getByRole('button', { name: 'Open timer: Read' }).click();
  await page.getByRole('button', { name: 'Stop without finishing' }).click();
  await expect(page.getByRole('button', { name: 'Keep going' })).toBeFocused();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Keep going' }).click();
  await expect(page.getByRole('button', { name: 'Stop without finishing' })).toBeFocused();
  await page.getByRole('button', { name: 'Stop without finishing' }).click();
  await page.getByRole('button', { name: 'Stop timer' }).click();
  await expect(page.getByText('No timer is running. This one takes 15 min.')).toBeVisible();
  await page.goto('./#/today');
  await expect(page.getByRole('status')).toHaveText('0 of 2 done');
});

test('losing the connection: it keeps counting, and is saved on return', async ({ page, context }) => {
  await endTimerIn(email, 5);
  await page.reload();
  await expect(page.getByRole('timer')).toHaveText(/^0:0[1-5]$/);
  await context.setOffline(true);
  await expect(page.getByText('This is saved as soon as the connection is back.')).toBeVisible({ timeout: 15_000 });
  await context.setOffline(false);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Read is done', { timeout: 15_000 });
});

test('opening the timer without a connection still shows it', async ({ page, context }) => {
  await page.goto('./#/today');
  await page.reload(); // forget the timer page itself
  await expect(page.getByRole('timer')).toBeVisible();
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Open timer: Read' }).click();
  await expect(page.getByRole('timer')).toHaveText(/^14:\d\d$/);
});

test('when the end cannot be saved, it keeps trying by itself', async ({ page }) => {
  await endTimerIn(email, 4);
  await page.reload();
  await expect(page.getByRole('timer')).toHaveText(/^0:0[1-4]$/);
  // Connected, but nothing gets through
  await page.route('**/rest/v1/**', (route) => route.abort());
  await expect(page.getByText('This is saved as soon as the connection is back.')).toBeVisible({ timeout: 20_000 });
  await page.unroute('**/rest/v1/**');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Read is done', { timeout: 20_000 });
});

test('leaving Today while the timer starts does not pull you back', async ({ page }) => {
  await page.getByRole('button', { name: 'Stop without finishing' }).click();
  await page.getByRole('button', { name: 'Stop timer' }).click();
  await page.goto('./#/today');
  await page.route('**/rpc/start_timer', async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  const started = page.waitForResponse('**/rpc/current_timer');
  await page.getByRole('button', { name: 'Start timer: Read' }).click();
  await page.goto('./#/habits/new');
  await page.getByLabel('Name').fill('Half written');
  await started;
  await page.waitForTimeout(500);
  await expect(page.getByLabel('Name')).toHaveValue('Half written');
});
