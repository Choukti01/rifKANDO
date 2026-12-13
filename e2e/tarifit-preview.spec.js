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
  const button = nav.getByRole('button', { name: 'Tarifit', exact: true });
  const preview = page.getByRole('complementary', { name: 'Tarifit language preview' });
  await expect(preview).toHaveCount(0);
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(preview.getByText('Azul!')).toHaveAttribute('lang', 'rif');
  await expect(nav.getByRole('link', { name: 'Macca', exact: true })).toHaveAttribute('lang', 'rif');
  await nav.getByRole('link', { name: 'Macca', exact: true }).click();
  await expect(page).toHaveURL(/\/food-market$/);
  await expect(page.locator('.mida-kicker')).toHaveText('Macca');
  await page.reload();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.mida-kicker')).toHaveText('Macca');
  await nav.getByRole('link', { name: 'Products', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Products', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('narrow mobile keeps language controls usable and restores Arabic direction', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await page.getByRole('button', { name: 'Tarifit', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tarifit', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Arabic', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByRole('complementary', { name: 'Tarifit language preview' })).toHaveCount(0);
});
