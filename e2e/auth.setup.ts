import { expect, test as setup } from '@playwright/test';
import { createAccount, password } from './localSupabase';

// Signs in once and saves the session, so the other tests can start signed in.
setup('sign in', async ({ page }) => {
  await createAccount('shared@example.test');
  await page.goto('./');
  await page.getByLabel('Email').fill('shared@example.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  // Keep the garden still in the other tests: on a slow computer the walking animals make them slow too.
  // garden.spec.ts tests the moving garden.
  await page.evaluate(() => localStorage.setItem('still-garden', 'yes'));
  await page.context().storageState({ path: 'e2e/.auth/session.json' });
});
