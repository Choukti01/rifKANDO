import { expect, test } from '@playwright/test';

test('discovery loads on demand, uses favorites only by choice, and isolates section failures', async ({ page }) => {
  const calls = [];
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    const path = url.pathname.slice(4);
    if (url.searchParams.get('limit') === '12') calls.push(url.href);
    if (path === '/auth/session') return route.fulfill({ json: { authenticated: true, csrfToken: 'test-only', user: { id: 9, name: 'Buyer', role: 'buyer' } } });
    if (path === '/favorites') return route.fulfill({ json: { favorites: [{ type: 'product', item_id: 12, title: 'Camera' }] } });
    if (path === '/products') return route.fulfill({ json: { products: url.searchParams.get('section') === 'mida'
      ? [{ id: 15, title: 'Local honey', marketplace_section: 'mida', stock: 3 }]
      : [{ id: 10, title: 'Chair', stock: 1 }, { id: 11, title: 'Camera lens', stock: 4 },
        { id: 12, title: 'Camera', stock: 1 }, { id: 13, title: 'Sold out item', stock: 0 }] } });
    if (path === '/services' && url.searchParams.get('limit') === '12') return route.fulfill({ status: 503, json: {} });
    if (path === '/courses') return route.fulfill({ json: { courses: [{ id: 8, title: 'Design class' }] } });
    if (path === '/findit/requests') return route.fulfill({ json: { requests: [{ id: 8, title: 'Wanted bicycle', status: 'active' }] } });
    return route.fulfill({ json: {} });
  });
  await page.goto('/', { waitUntil: 'commit' });
  const entry = page.locator('footer a[href="/discover"]');
  await expect(page.locator('.hero-content .home-findit-link')).toHaveText('Looking for something? Try FINDit', { timeout: 12000 });
  await expect(page.locator('.hero-content video, .hero-content a[href="/discover"], .hero-content a[href="/en/marketplace-guide"]')).toHaveCount(0);
  await expect(page.locator('footer a[href="/en/marketplace-guide"]')).toHaveCount(1);
  await entry.scrollIntoViewIfNeeded();
  await expect(entry).toHaveAccessibleName('Discover on rifKANDO');
  await expect(entry).toBeVisible({ timeout: 12_000 });
  expect(calls).toHaveLength(0);
  await entry.click();
  const products = page.getByRole('region', { name: 'Products', exact: true });
  await expect(products.locator('li').first()).toHaveText('Chair');
  await expect(page.getByRole('region', { name: 'Services' }).getByRole('status')).toHaveText('This section could not load.');
  await expect(page.getByRole('link', { name: 'Local honey' })).toHaveAttribute('href', '/product/15');
  await expect(page.getByRole('link', { name: 'Design class' })).toHaveAttribute('href', '/course/8');
  await expect(page.getByRole('link', { name: 'Wanted bicycle' })).toHaveAttribute('href', '/findit?search=Wanted+bicycle');
  await expect(products.getByText('Sold out item')).toHaveCount(0);
  const personalized = page.getByRole('checkbox', { name: 'Use my saved items' });
  await personalized.check();
  await expect(products.locator('li').first()).toHaveText('Camera lens');
  await expect(products.getByRole('link', { name: 'Camera', exact: true })).toHaveCount(0);
  expect(calls).toHaveLength(5);
  expect(calls.every(url => !url.includes('Camera'))).toBe(true);
  await personalized.uncheck();
  await expect(products.locator('li').first()).toHaveText('Chair');
  await page.locator('.mobile-language-trigger').click();
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'اكتشف ريفكاندو' })).toBeVisible();
  await expect(page.locator('.trust-center')).toHaveAttribute('dir', 'rtl');
});
