import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\/(?:accounts\.google\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, route => route.abort());
  await page.route('**/health', route => route.fulfill({ json: { status: 'ok' } }));
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/auth/session') return route.fulfill({ json: { authenticated: false } });
    if (path === '/api/auth/methods') return route.fulfill({ json: { google: true } });
    return route.fulfill({ json: { products: [], requests: [], courses: [], services: [], pagination: { total: 0, totalPages: 1 } } });
  });
});

test('Tarifit is opt-in and persists across Food Market, Products and reload', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 850 });
  await page.goto('/');
  const nav = page.getByRole('navigation').first();
  const button = nav.getByRole('button', { name: 'Tarifact', exact: true });
  const preview = page.getByRole('complementary', { name: 'Tarifact language preview' });
  await expect(preview).toHaveCount(0);
  await button.click();
  await expect(button).toHaveText('Tarifact');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(preview.getByText('Azul!')).toHaveAttribute('lang', 'rif');
  await expect(page.getByRole('heading', { name: 'Aɣ. Af. Aqḍu. Ɛfu.' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Suq n Wammar', exact: true })).toHaveAttribute('lang', 'rif');
  await nav.getByRole('link', { name: 'Suq n Wammar', exact: true }).click();
  await expect(page).toHaveURL(/\/food-market$/);
  await expect(page.locator('.mida-kicker')).toHaveText('Suq n Wammar');
  await page.reload();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.mida-kicker')).toHaveText('Suq n Wammar');
  await nav.getByRole('link', { name: 'Afaris', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Afaris', exact: true })).toBeVisible();
  await nav.getByRole('link', { name: 'Tiɣriwin', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tiɣriwin', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('narrow mobile keeps language controls usable and restores Arabic direction', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await page.getByRole('button', { name: 'Tarifact', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tarifact', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Taɛrabt', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByRole('complementary', { name: 'Tarifact language preview' })).toHaveCount(0);
  const tarifact = page.getByRole('button', { name: 'Tarifact', exact: true });
  if (!(await tarifact.isVisible())) await page.locator('.mobile-menu-btn').click();
  await tarifact.click();
  await expect(page.getByRole('link', { name: 'Afit', exact: true }).first()).toBeVisible();
});

test('Tarifact displays the translated FINDit headline and search controls on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.addInitScript(() => localStorage.setItem('rifkando_language', 'rif'));
  await page.goto('/findit');
  await expect(page.getByRole('heading', { name: 'Tesriḍ kra n wayen iɣef?' })).toBeVisible();
  await expect(page.getByPlaceholder('Nadi tuttriwin n umsag...')).toBeVisible();
  await expect(page.getByText('Afit', { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('Ulac tuttriwin ittweḥlin ɣer zzat')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
