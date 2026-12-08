import { expect, test } from '@playwright/test';

const apiResponses = {
  '/auth/me': { status: 401, body: { error: 'Authentication required' } },
  '/auth/session': { status: 401, body: { error: 'Authentication required' } },
  '/auth/refresh': { status: 401, body: { error: 'Session expired' } },
  '/products': { status: 200, body: { products: [], pagination: { total: 0, totalPages: 1 } } },
  '/courses': { status: 200, body: { courses: [], pagination: { total: 0, totalPages: 1 } } },
  '/services': { status: 200, body: { services: [], pagination: { total: 0, totalPages: 1 } } },
  '/findit/requests': { status: 200, body: { requests: [], pagination: { total: 0, totalPages: 1 } } },
  '/digital': { status: 200, body: { products: [], pagination: { total: 0, totalPages: 1 } } },
  '/bookings': { status: 200, body: { bookings: [], pagination: { total: 0, totalPages: 1 } } },
};

// Third-party Google and font assets are intentionally not part of these
// deterministic route tests. `commit` proves that the SPA response arrived;
// each assertion below then proves that the actual application rendered.
// This avoids turning an external font or OAuth request into a false route
// failure in our release gate.
const visit = async (page, path) => {
  const response = await page.goto(path, { waitUntil: 'commit' });
  expect(response).not.toBeNull();
};

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\/(?:accounts\.google\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, (route) => route.abort());
  await page.route('**/health', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) }));
  await page.route('**/api/**', async (route) => {
    const requestUrl = new URL(route.request().url());
    const response = apiResponses[requestUrl.pathname.replace('/api', '')];

    await route.fulfill({
      status: response?.status ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(response?.body ?? {}),
    });
  });
});

test('clears obsolete localStorage credentials during browser startup', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'legacy-bearer-token');
    localStorage.setItem('user', JSON.stringify({ id: 7, role: 'admin' }));
  });

  await visit(page, '/');
  await expect.poll(() => page.evaluate(() => ({
    token: localStorage.getItem('token'),
    user: localStorage.getItem('user'),
  })), { timeout: 12000 }).toEqual({ token: null, user: null });
  await expect(page.getByRole('link', { name: 'rifKANDO home' }).first()).toBeVisible();
});

test('public catalogue navigation renders the products page', async ({ page }) => {
  await visit(page, '/');
  await page.locator('.nav-links-desktop a[href="/products"]').click();

  await expect(page).toHaveURL(/\/products$/);
  await expect(page.locator('.products-page')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Products', exact: true })).toBeVisible();
  const usedAsNew = page.getByRole('button', { name: 'Used as new', exact: true });
  await usedAsNew.click();
  await expect(usedAsNew).toHaveClass(/active/);
});

test('global search uses server pagination and offers FINDit only for a valid zero-result response', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const requests = [];
  await page.route('**/api/products**', route => {
    const params = new URL(route.request().url()).searchParams;
    const query = params.get('search');
    if (query) requests.push({ query, page: params.get('page'), sort: params.get('sortBy') });
    if (query === 'offline') return route.fulfill({ status: 503, json: { error: 'Unavailable' } });
    const second = params.get('page') === '2';
    const products = query === 'huile d’olive' ? [{ id: second ? 82 : 81, title: second ? 'Deuxième annonce' : 'Huile d’olive locale', price: 60 }] : [];
    return route.fulfill({ json: { success: true, products, pagination: { total: products.length ? 21 : 0, totalPages: products.length ? 2 : 1 } } });
  });
  await visit(page, '/search?q=' + encodeURIComponent('huile d’olive'));
  await expect(page.getByText('Huile d’olive locale', { exact: true })).toBeVisible();
  await page.locator('.catalog-discovery__pages button').last().click();
  await expect(page.getByText('Deuxième annonce', { exact: true })).toBeVisible();
  expect(requests).toContainEqual({ query: 'huile d’olive', page: '2', sort: 'relevance' });
  const input = page.locator('.catalog-discovery input[name="q"]');
  await input.fill('offline');
  await input.press('Enter');
  await expect(page.locator('.service-unavailable')).toBeVisible();
  await expect(page.locator('.catalog-search-empty')).toHaveCount(0);
  await input.fill('unlisted item');
  await input.press('Enter');
  await expect(page.locator('.catalog-search-empty a')).toHaveAttribute('href', '/findit');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('Food Market keeps Arabic input visible and searches only after submission', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.addInitScript(() => localStorage.setItem('rifkando_language', 'ar'));
  const queries = [];
  await page.route('**/api/products**', route => {
    const params = new URL(route.request().url()).searchParams;
    const search = params.get('search');
    if (params.get('section') === 'mida' && search) queries.push(search);
    return route.fulfill({ json: { success: true, products: [], pagination: { total: 0, totalPages: 1 } } });
  });
  await visit(page, '/food-market?channel=kitchen');
  const input = page.locator('.mida-filters input[name="search"]');
  await input.fill('زيت الزيتون');
  await expect(input).toHaveValue('زيت الزيتون');
  expect(queries).toEqual([]);
  await input.press('Enter');
  await expect(page.locator('.catalog-search-empty a')).toHaveAttribute('href', '/findit');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(queries).toEqual(['زيت الزيتون']);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('active marketplace sections render and only parked sections show their status', async ({ page }) => {
  for (const [path, selector] of [['/courses', '.courses-page'], ['/services', '.services-marketplace-page'], ['/findit', '.findit-page'], ['/food-market', '.mida-page']]) {
    await visit(page, path);
    await expect(page.locator(selector)).toBeVisible();
    await expect(page.locator(`${selector} h1`)).toBeVisible();
  }

  await visit(page, '/digital');
  await expect(page).toHaveURL(/\/food-market$/);
  await expect(page.locator('.mida-page')).toBeVisible();

  await visit(page, '/bookings');
  await expect(page.locator('.under-development')).toBeVisible();
  await expect(page.getByRole('heading', { name: /under development/i })).toBeVisible();
});

test('service discovery switches to Arabic with right-to-left layout', async ({ page }) => {
  await visit(page, '/services');
  await page.getByRole('button', { name: 'Arabic', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('textbox', { name: 'اللغة', exact: true })).toBeVisible();
});

test('public contact and legal pages use the rifKANDO mailbox', async ({ page }) => {
  for (const [path, linkCount] of [['/contact', 1], ['/terms', 1], ['/privacy', 2]]) {
    await visit(page, path);
    await expect(page.locator('a[href^="mailto:"]')).toHaveCount(linkCount);
    await expect(page.locator('a[href="mailto:team@rifkando.com"]')).toHaveCount(linkCount);
    await expect(page.getByText('team@rifkando.com', { exact: true })).toBeVisible();
  }
});

test('homepage guidance works before catalog data and opens Thunderbolt only on request', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  let widgetRequests = 0;
  let widgetReferrer;
  let releaseProducts;
  const pendingProducts = new Promise(resolve => { releaseProducts = resolve; });
  await page.route('**/api/products**', async route => {
    await pendingProducts;
    await route.fulfill({ json: { products: [], pagination: { total: 0, totalPages: 1 } } });
  });
  await page.route('https://widget.thunderbolt.com/widget/**', async route => {
    widgetRequests += 1;
    widgetReferrer = (await route.request().allHeaders()).referer;
    await route.fulfill({ contentType: 'text/html', body: '<h1>Thunderbolt chat fixture</h1>' });
  });
  try {
    await visit(page, '/');
    const guide = page.locator('.rifkando-welcome-guide');
    await expect(guide.getByRole('heading', { name: 'New to rifKANDO?' })).toBeVisible();
    await expect(guide.getByRole('link', { name: 'Browse products' })).toHaveAttribute('href', '/products');
    await expect(guide.getByRole('link', { name: 'Request an item' })).toHaveAttribute('href', '/findit');
    await expect(guide.getByRole('link', { name: 'Start selling' })).toHaveAttribute('href', '/choose-seller-type');
    await expect(guide.locator('iframe')).toHaveCount(0);
    expect(widgetRequests).toBe(0);

    const menu = page.locator('.mobile-menu-btn');
    await menu.click();
    await page.locator('#mobile-navigation .language-switcher button').filter({ hasText: /^العربية$/ }).click();
    await menu.click();
    await expect(guide.getByRole('heading', { name: 'جديد على rifKANDO؟' })).toBeVisible();
    await expect(guide.getByRole('link', { name: 'احصل على المساعدة بلغتك' })).toHaveAttribute('href', '/help');
    await guide.getByRole('button', { name: 'تحدّث مع المساعد بالإنجليزية' }).click();
    const frame = guide.locator('iframe');
    await expect(frame).toHaveAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms');
    await expect(frame.contentFrame().getByRole('heading', { name: 'Thunderbolt chat fixture' })).toBeVisible();
    const fallback = guide.getByRole('link', { name: 'افتح Thunderbolt في علامة تبويب جديدة' });
    await expect(fallback).toHaveAttribute('rel', 'noopener noreferrer');
    expect(widgetRequests).toBe(1);
    expect(widgetReferrer).toBeUndefined();
    await guide.getByRole('button', { name: 'أغلق المحادثة' }).click();
    await expect(frame).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  } finally {
    releaseProducts();
  }
});

test('Help Center answers in three languages and keeps private questions off the network', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const privateMarker = 'local-only-776512';
  const leaks = [];
  page.on('request', request => {
    if (request.url().includes(privateMarker) || request.postData()?.includes(privateMarker)) leaks.push(request.url());
  });
  await visit(page, '/help');
  const assistant = page.locator('.ask-rifkando');
  const answer = assistant.getByRole('status');
  const input = assistant.getByRole('searchbox');
  await expect(assistant.getByRole('heading', { name: 'Ask rifKANDO' })).toBeVisible();
  await assistant.getByRole('button', { name: 'Track an order' }).click();
  await expect(answer.getByRole('link')).toHaveAttribute('href', '/orders');

  const menu = page.locator('.mobile-menu-btn');
  await menu.click();
  await page.locator('#mobile-navigation .language-switcher button').filter({ hasText: /^FR$/ }).click();
  await menu.click();
  await expect(assistant.getByRole('heading', { name: 'Interrogez rifKANDO' })).toBeVisible();
  await input.fill('Quels sont les frais de livraison ?');
  await input.press('Enter');
  await expect(answer).toContainText('Paiement à la livraison');

  await menu.click();
  await page.locator('#mobile-navigation .language-switcher button').filter({ hasText: /^العربية$/ }).click();
  await menu.click();
  await expect(assistant).toHaveAttribute('dir', 'rtl');
  await input.fill('كيف أستعمل جدها؟');
  await input.press('Enter');
  await expect(answer.getByRole('link')).toHaveAttribute('href', '/findit');
  await expect(answer).toContainText('انشر طلبًا');
  await input.fill(privateMarker);
  await input.press('Enter');
  await expect(answer.getByRole('link')).toHaveAttribute('href', '/contact');
  await expect(assistant.locator('a[href="mailto:team@rifkando.com"]')).toBeVisible();
  await expect(assistant).not.toContainText(privateMarker);
  expect(leaks).toEqual([]);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('unauthenticated visitors cannot enter checkout', async ({ page }) => {
  await visit(page, '/checkout');

  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout$/);
  await expect(page.locator('.auth-page')).toBeVisible();
});

test('Google sign-in loads on demand and stays available between login and registration', async ({ page }) => {
  let googleScriptRequests = 0;
  await page.route('https://accounts.google.com/gsi/client', route => {
    googleScriptRequests += 1;
    return route.fulfill({ contentType: 'application/javascript', body: `
      window.google = { accounts: { id: {
        initialize(options) { this.callback = options.callback; },
        renderButton(element) {
          const button = document.createElement('button');
          button.textContent = 'Test Google sign-in';
          button.onclick = () => this.callback({ credential: 'browser-fixture-credential' });
          element.replaceChildren(button);
        },
        cancel() {}
      } } };
    ` });
  });
  await page.route('**/api/auth/google', route => {
    expect(route.request().postDataJSON()).toEqual({ credential: 'browser-fixture-credential' });
    return route.fulfill({ json: {
      csrfToken: 'browser-test-only',
      user: { id: 17, name: 'Test Buyer', email: 'buyer@example.test', role: 'buyer' },
    } });
  });

  await visit(page, '/products');
  await expect(page.locator('.products-page')).toBeVisible();
  expect(googleScriptRequests).toBe(0);
  await visit(page, '/login');
  const googleButton = page.getByRole('button', { name: 'Test Google sign-in' });
  await expect(googleButton).toBeVisible();
  await page.locator('.auth-card a[href="/register"]').click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(googleButton).toBeVisible();
  expect(googleScriptRequests).toBe(1);
  await googleButton.click();
  await expect(page).toHaveURL(/\/$/);
});

test('COD checkout distinguishes item subtotal from a delivery quote on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route('**/api/auth/session', route => route.fulfill({ json: {
    authenticated: true, csrfToken: 'browser-test-only',
    user: { id: 17, name: 'Test Buyer', email: 'buyer@example.test', phone: '+212600000000', role: 'buyer' },
  } }));
  await page.route('**/api/cart', route => route.fulfill({ json: {
    cart: route.request().method() === 'GET' ? [{ product_id: 7, title: 'Test item', price: 80, quantity: 1 }] : [],
  } }));
  let submitted;
  let quoted = false;
  await page.route('**/api/orders', route => {
    submitted = route.request().postDataJSON();
    return route.fulfill({ json: { success: true, order: { id: 41 } } });
  });
  await page.route('**/api/orders/41', route => route.fulfill({ json: { order: {
    id: 41, order_number: 'TEST-ORDER', status: 'processing', payment_method: 'cash', payment_status: 'pending',
    created_at: '2026-12-07T12:00:00Z', total: quoted ? 105 : 80,
    items: [{ id: 1, title: 'Test item', price: 80, price_minor: 8000, quantity: 1 }],
    fulfillments: [{ id: 1, status: 'confirmed', source: 'product', expected_cod_amount_minor: quoted ? 10500 : 8000,
      customer_delivery_fee_minor: quoted ? 2500 : 0, delivery_fee_quoted_at: quoted ? '2026-12-07T12:05:00Z' : null }],
  } } }));

  await visit(page, '/checkout');
  await expect(page.locator('.order-summary .cod-price-summary')).toContainText('Quote pending');
  await page.locator('#checkout-address').fill('12 Test Avenue');
  await page.locator('#checkout-city').fill('Nador');
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await page.getByRole('button', { name: 'Review order' }).click();
  const review = page.locator('.checkout-form .cod-price-summary');
  await expect(review).toContainText('Items subtotal');
  await expect(review.locator('.cod-price-summary__final')).toContainText('Not yet confirmed');
  await expect(review.locator('.cod-price-summary__final')).not.toContainText('80');
  await expect(review).toContainText('No payment now.');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Place COD order' }).click();
  await expect(page).toHaveURL(/\/orders\/41$/);
  expect(submitted.total).toBe(80);
  expect(submitted.paymentMethod).toBe('cash');
  const order = page.locator('.order-summary .cod-price-summary');
  await expect(order.locator('.cod-price-summary__final')).toContainText('Not yet confirmed');
  const supportLink = page.getByRole('link', { name: 'Email support with this order' });
  await expect(supportLink).toHaveAttribute('href', /^mailto:team@rifkando\.com\?/);
  const supportDraft = new URL(await supportLink.getAttribute('href'));
  expect(supportDraft.searchParams.get('subject')).toContain('TEST-ORDER');
  expect(supportDraft.searchParams.get('body')).toContain('Order: TEST-ORDER');
  quoted = true;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(order.locator('.cod-price-summary__final')).toContainText('105');
  await expect(order).toContainText('25');
});

test('a seller can resume and preview both listing types on a narrow Arabic screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.route('**/api/auth/session', route => route.fulfill({ json: {
    authenticated: true, csrfToken: 'browser-test-only', user: { id: 7, name: 'Demo seller', role: 'seller', sellerType: 'product' },
  } }));
  await page.addInitScript(() => localStorage.setItem('rifkando_language', 'ar'));
  for (const section of ['products', 'food-market']) {
    const title = section === 'products' ? 'وعاء من خشب الزيتون' : 'زيت زيتون محلي';
    await visit(page, `/seller/dashboard/${section}/add`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.locator('form [name="title"]').fill(title);
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some(key =>
      key.startsWith('rifkando:listing-draft:') && localStorage.getItem(key)?.includes(document.querySelector('form [name="title"]').value)))).toBe(true);
    await page.reload();
    await expect(page.locator('form [name="title"]')).toHaveValue(title);
    await page.getByText('معاينة الإعلان للمشترين', { exact: true }).click();
    await expect(page.locator('.listing-launch__preview').getByRole('heading', { name: title })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test.describe('mobile public navigation', () => {
  test('opens the menu and reaches a marketplace section without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await visit(page, '/');

    const menuButton = page.getByRole('button', { name: 'Open navigation menu', exact: true });
    await expect(menuButton).toBeVisible();
    await menuButton.click();
    await expect(page.getByRole('button', { name: 'Close navigation menu', exact: true })).toHaveAttribute('aria-expanded', 'true');

    const mobileNavigation = page.locator('#mobile-navigation');
    await expect(mobileNavigation).toBeVisible();
    await mobileNavigation.getByRole('link', { name: 'Services', exact: true }).click();

    await expect(page).toHaveURL(/\/services$/);
    await expect(page.locator('.services-marketplace-page')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
