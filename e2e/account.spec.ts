import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createAccount, mailUrl, password } from './localSupabase';

test.use({ storageState: { cookies: [], origins: [] } }); // start signed out

async function signIn(page: Page, email: string, pass: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(pass);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('signed out: every page asks you to sign in, but the gate stays open', async ({ page }) => {
  for (const path of ['', '#/wallet', '#/settings', '#/missing']) {
    await page.goto(`./${path}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back');
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('./#/gate?app=instagram');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Instagram can wait a moment');
});

test('sign in, save the timezone, reload, sign out', async ({ page }, info) => {
  const email = `account-${info.project.name}@example.test`;
  await createAccount(email);
  await page.goto('./#/settings');

  await signIn(page, email, 'wrong password');
  await expect(page.getByRole('alert')).toHaveText(/do not match/);

  await signIn(page, email, password);
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible(); // still on Settings
  await expect(page.getByText('midnight in UTC')).toBeVisible();
  await page.getByRole('button', { name: 'Use Europe/Berlin instead' }).click();
  await expect(page.getByText('midnight in Europe/Berlin')).toBeVisible();

  await page.reload();
  await expect(page.getByText('midnight in Europe/Berlin')).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back');
});

test('forgotten password: the emailed link works in another browser, once', async ({ page, browser }, info) => {
  const email = `reset-${info.project.name}@example.test`;
  await createAccount(email);
  await page.goto('./');
  await page.getByRole('button', { name: 'Forgot your password?' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Email me a link' }).click();
  await expect(page.getByRole('status')).toContainText('a link is on its way');

  const inbox = await page.request.get(`${mailUrl}/api/v1/search?query=to:${email}`);
  const { messages } = (await inbox.json()) as { messages: { ID: string }[] };
  const mail = await page.request.get(`${mailUrl}/api/v1/message/${messages[0]?.ID}`);
  const link = /href="([^"]+)"/.exec(((await mail.json()) as { HTML: string }).HTML)?.[1]?.replaceAll('&amp;', '&');

  const other = await (await browser.newContext({ storageState: undefined })).newPage();
  await other.goto(link ?? '');
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('Set your new password');
  expect((await new AxeBuilder({ page: other }).analyze()).violations).toEqual([]);
  await other.reload(); // must not skip the reset
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('Set your new password');
  await other.getByLabel('New password').fill('a different long one');
  await other.getByRole('button', { name: 'Save password' }).click();
  await expect(other.getByRole('navigation', { name: 'Main' })).toBeVisible();

  await page.goto(link ?? '');
  await expect(page.getByRole('status')).toContainText('too old or was already used');
  await signIn(page, email, 'a different long one');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A clear page for today');
});

test('losing the connection: saving says so, and signing out still works', async ({ page, context }, info) => {
  const email = `offline-${info.project.name}@example.test`;
  await createAccount(email);
  await page.goto('./#/settings');
  await signIn(page, email, password);
  await expect(page.getByText('midnight in UTC')).toBeVisible();

  await context.setOffline(true);
  await page.getByRole('button', { name: 'Use Europe/Berlin instead' }).click();
  await expect(page.getByRole('alert')).toContainText('That was not saved');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back');
  await expect(page.getByRole('status')).toContainText('signed out on this device');
});
