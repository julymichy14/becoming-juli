import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pages = ['today', 'habits', 'wallet', 'growth', 'journal', 'settings', 'gate?app=tiktok', 'missing'];

for (const path of pages) {
  test(`${path}: accessible, and never scrolls sideways`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto(`./#/${path}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);

    // 320px is the narrowest iPhone, and also what 400% zoom on a laptop looks like.
    await page.setViewportSize({ width: 320, height: 568 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    expect(errors).toEqual([]);
  });
}

test('main navigation reaches every section', async ({ page }, info) => {
  await page.goto('./');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const onMac = info.project.name === 'mac';
  await expect(nav.getByRole('link')).toHaveCount(onMac ? 6 : 4);

  for (const link of await nav.getByRole('link').all()) {
    const box = await link.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'page');
  }

  if (!onMac) {
    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/#\/settings$/);
  }
});

test('opens without a connection after the first visit', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright cannot run service workers offline in WebKit; check on the iPhone');
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.goto('./?fresh#/habits');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Habits that are entirely yours');
});

test('offline with an expired session: still opens signed in, without waiting', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Playwright cannot run service workers offline in WebKit; check on the iPhone');
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('becoming-juli-session') ?? '{}');
    localStorage.setItem('becoming-juli-session', JSON.stringify({ ...session, expires_at: 1 }));
  });
  await context.setOffline(true);
  await page.goto('./?fresh#/settings');
  await expect(page.getByText('Signed in as shared@example.test')).toBeVisible({ timeout: 2000 });
});
