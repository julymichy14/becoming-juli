import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createAccount, password } from './localSupabase';

// These tests fake some replies. In WebKit a service worker would carry requests past the fakes.
test.use({ storageState: { cookies: [], origins: [] }, serviceWorkers: 'block' });

/** Each test gets its own empty account, so tests never see each other's habits. */
test.beforeEach(async ({ page }, info) => {
  const email = `habits-${info.project.name}-${info.line}@example.test`;
  await createAccount(email);
  await page.goto('./#/habits');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('link', { name: 'Add a habit' })).toBeVisible();
});

async function addHabit(page: Page, name: string, options: { reflection?: boolean } = {}) {
  await page.goto('./#/habits/new');
  await page.getByLabel('Name').fill(name);
  if (options.reflection) await page.getByLabel('Write a few words about it').check();
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByRole('link', { name })).toBeVisible();
}

async function expectAccessible(page: Page) {
  // Wait for the plant's color to settle, or its fading colors are measured halfway.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)));
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const size = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 568 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  if (size) await page.setViewportSize(size);
}

test('a habit from planting to deleting', async ({ page }) => {
  await page.getByRole('link', { name: 'Add a habit' }).click();
  await expectAccessible(page);
  for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) {
    await page.getByLabel(day).uncheck();
  }
  await page.getByLabel('Name').fill('Read');
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByRole('alert')).toHaveText('Choose at least one day.');
  for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) {
    await page.getByLabel(day).check();
  }
  await page.getByLabel('Lavender').check();
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByRole('link', { name: 'Read' })).toContainText('Every day · 15 min · Required');
  await expectAccessible(page);

  // Finish it, undo it, finish it again, and find it done after a reload
  await page.goto('./#/today');
  await expect(page.getByRole('status')).toHaveText('0 of 1 done');
  // By keyboard, because Safari does not focus a button that is tapped
  await page.getByRole('button', { name: 'Mark done: Read' }).press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Everything is in bloom');
  await expect(page.getByRole('button', { name: 'Undo: Read' })).toBeFocused();
  await page.getByRole('button', { name: 'Undo: Read' }).click();
  await expect(page.getByRole('status')).toHaveText('0 of 1 done');
  await page.getByRole('button', { name: 'Mark done: Read' }).click();
  await expect(page.getByRole('status')).toHaveText('1 of 1 done');
  await page.reload();
  await expect(page.getByRole('status')).toHaveText('1 of 1 done');
  await expectAccessible(page);

  // Renaming leaves today's finished habit as it was
  await page.goto('./#/habits');
  await page.getByRole('link', { name: 'Read' }).click();
  await expect(page.getByLabel('Lavender')).toBeChecked();
  await page.getByLabel('Name').fill('Read slowly');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('link', { name: 'Read slowly' })).toBeVisible();
  await page.goto('./#/today');
  await expect(page.getByRole('heading', { name: 'Read', exact: true })).toBeVisible();

  // Pause, resume, archive, delete
  const open = async () => {
    await page.goto('./#/habits');
    await page.getByRole('link', { name: 'Read slowly' }).click();
  };
  await open();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await open();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByRole('heading', { name: 'Growing now' })).toBeVisible();
  await open();
  await page.getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByRole('heading', { name: 'Archived' })).toBeVisible();
  await open();
  await page.getByRole('button', { name: 'Delete this habit' }).click();
  await expect(page.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(page.getByRole('button', { name: 'Delete this habit' })).toBeFocused();
  await page.getByRole('button', { name: 'Delete this habit' }).click();
  await page.getByRole('button', { name: 'Delete forever' }).click();
  await expect(page.getByText('Nothing is chosen for you.')).toBeVisible();
  await page.goto('./#/today');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A clear page for today');
});

test('a reflection habit asks for a few words, and undoing keeps them', async ({ page }) => {
  await addHabit(page, 'Devotional', { reflection: true });
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Write about it: Devotional' }).click();
  await expect(page.getByLabel('How did it go?')).toBeFocused();
  await expectAccessible(page);
  await page.getByLabel('How did it go?').fill('Quiet and <b>good</b>.');
  await page.getByRole('button', { name: 'Save and finish' }).click();
  await expect(page.getByText('Quiet and <b>good</b>.')).toBeVisible(); // shown as text, never as code
  await expect(page.getByRole('button', { name: 'Undo: Devotional' })).toBeFocused();
  await page.getByRole('button', { name: 'Undo: Devotional' }).click();
  await page.getByRole('button', { name: 'Write about it: Devotional' }).click();
  await expect(page.getByLabel('How did it go?')).toHaveValue('Quiet and <b>good</b>.');
});

test('says so when something was not saved', async ({ page, context }) => {
  await addHabit(page, 'W'.repeat(80)); // the longest name, without spaces
  await expectAccessible(page);
  await page.goto('./#/today');
  const button = page.getByRole('button', { name: /^Mark done/ });
  await expect(button).toBeVisible();
  await expectAccessible(page);

  await context.setOffline(true);
  await button.click();
  await expect(page.getByRole('alert')).toContainText('That was not saved');
  await expect(page.getByRole('status')).toHaveText('0 of 1 done');
  await context.setOffline(false);

  // As if midnight passed while the page was open
  await page.route('**/rpc/complete_habit', (route) =>
    route.fulfill({ status: 400, json: { code: 'P0001', message: 'new_day', details: null, hint: null } }),
  );
  await button.click();
  await expect(page.getByRole('alert')).toContainText('A new day has begun');
});

test('adding again after a lost reply makes one habit, and a double tap deletes cleanly', async ({ page }) => {
  await page.goto('./#/habits/new');
  await page.getByLabel('Name').fill('Stretch');
  // The first time, the database saves it but the answer never arrives
  await page.route(
    '**/rpc/save_habit',
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByRole('alert')).toContainText('That was not saved');
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByRole('link', { name: 'Stretch' })).toHaveCount(1);

  await page.getByRole('link', { name: 'Stretch' }).click();
  await page.getByRole('button', { name: 'Delete this habit' }).click();
  await page.getByRole('button', { name: 'Delete forever' }).dblclick();
  await expect(page.getByText('Nothing is chosen for you.')).toBeVisible();
});

test('midnight while writing: the words are kept, even if the habit is not planned for the new day', async ({
  page,
}) => {
  await addHabit(page, 'Devotional', { reflection: true });
  await page.goto('./#/today');
  await page.getByRole('button', { name: 'Write about it: Devotional' }).click();
  await page.getByLabel('How did it go?').fill('Unsaved thoughts');

  await page.route('**/rpc/complete_habit', (route) =>
    route.fulfill({ status: 400, json: { code: 'P0001', message: 'new_day', details: null, hint: null } }),
  );
  await page.route('**/rest/v1/habit_days*', (route) => route.fulfill({ json: [] }));
  await page.getByRole('button', { name: 'Save and finish' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A clear page for today');
  await expect(page.getByRole('alert')).toContainText('A new day has begun');
  await expect(page.getByText('Unsaved thoughts')).toBeVisible();
  await expectAccessible(page);
});
