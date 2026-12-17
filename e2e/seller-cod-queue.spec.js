import { expect, test } from '@playwright/test';

const session = { authenticated: true, csrfToken: 'browser-test-only', user: { id: 7, name: 'Test seller', role: 'seller', sellerType: 'product' } };
const parcel = (id, status, fields = {}) => ({ fulfillment_id: id, order_number: `COD-${id}`, fulfillment_status: status, item_title: 'Test parcel', expected_cod_amount_minor: 10000, seller_amount_minor: 9500, ...fields });

async function setup(page, locale = 'en') {
  const orders = [parcel(1, 'shipped', { delivery_report_outcome: 'returned' }), parcel(2, 'confirmed'), parcel(3, 'pending_confirmation', { confirmation_expires_at: '2099-01-01T10:00:00Z' }), parcel(4, 'cancelled')];
  const writes = [];
  await page.addInitScript(lang => localStorage.setItem('rifkando_language', lang), locale);
  await page.route(/^https:\/\/(?:accounts\.google\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, route => route.abort());
  await page.route('**/health', route => route.fulfill({ json: { status: 'ok' } }));
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/auth/session') return route.fulfill({ json: session });
    if (path === '/api/seller/orders') return route.fulfill({ json: { orders } });
    if (path === '/api/seller/cod-delivery-partner') return route.fulfill({ status: 503, json: {} });
    if (path === '/api/seller/cod-fulfillments/2' && route.request().method() === 'PATCH') {
      const { action } = route.request().postDataJSON();
      writes.push(action);
      if (action === 'request_handoff') orders[1].delivery_partner_contacted_at = '2026-12-13T10:00:00Z';
      return route.fulfill({ json: { success: true } });
    }
    return route.fulfill({ json: {} });
  });
  return writes;
}

test('seller queue prioritizes action, keeps pickup available and does not cancel without review', async ({ page }) => {
  const writes = await setup(page);
  await page.goto('/seller/dashboard/orders');
  const cards = page.locator('.seller-cod-order');
  await expect(cards.first()).toContainText('COD-3');
  await expect(cards.first()).toContainText('Quote pending');
  await page.getByRole('button', { name: /Needs your action/ }).click();
  await expect(cards).toHaveCount(2);
  const pickup = cards.filter({ hasText: 'COD-2' });
  await expect(pickup).toContainText('WhatsApp contact details are unavailable');
  await pickup.getByRole('button', { name: 'Cancel before pickup' }).click();
  await expect(pickup.getByRole('group', { name: 'Cancel this COD order?' })).toBeVisible();
  await pickup.getByRole('button', { name: 'Keep order' }).click();
  expect(writes).toEqual([]);
  await pickup.getByRole('button', { name: 'Request pickup' }).click();
  await expect(cards).toHaveCount(1);
  await page.getByRole('button', { name: /With the rifKANDO team/ }).click();
  await expect(cards.filter({ hasText: 'COD-2' })).toContainText('will set the delivery fee');
  await expect(cards.filter({ hasText: 'COD-1' })).toContainText('Reconciliation will verify it');
  expect(writes).toEqual(['request_handoff']);
});

for (const [locale, label, dir] of [['ar', 'يتطلب إجراءً منك', 'rtl'], ['fr', 'Votre action est requise', 'ltr']]) {
  test(`seller COD queue fits a narrow ${locale} screen`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await setup(page, locale);
    await page.goto('/seller/dashboard/orders?view=action');
    await expect(page.getByRole('button', { name: new RegExp(label) })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).toHaveAttribute('dir', dir);
    await expect(page.locator('.seller-cod-order')).toHaveCount(2);
    await expect(page.locator('.navbar .surface-wave-edge--header')).toHaveCount(1);
    await expect(page.locator('.footer .surface-wave-edge--footer')).toHaveCount(1);
    await expect(page.locator('.surface-wave-edge')).toHaveCount(2);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
