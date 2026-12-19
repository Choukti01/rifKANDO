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

async function expectSharedWaveEdges(page, { home = false } = {}) {
  await expect(page.locator('.surface-wave-edge')).toHaveCount(home ? 3 : 2);
  await expect(page.locator('.app-header-wave, .app-footer-wave')).toHaveCount(0);
  for (const [surface, edge] of [['.navbar', 'header'], ['.footer', 'footer']]) {
    const element = page.locator(surface);
    const wave = element.locator('.surface-wave-edge--' + edge);
    await expect(wave).toHaveAttribute('aria-hidden', 'true');
    await expect(wave).toHaveCSS('pointer-events', 'none');
    expect(await element.evaluate(node => getComputedStyle(node, '::before').getPropertyValue('mask-image'))).toContain('data:image/svg+xml');
    const [bounds, waveBounds] = await Promise.all([element.boundingBox(), wave.boundingBox()]);
    expect(Math.abs(waveBounds.y - (edge === 'header' ? bounds.y + bounds.height : bounds.y))).toBeLessThan(1);
  }
}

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

test('signed-in laptop homepage keeps the name inside the account menu', async ({ page }) => {
  const name = 'AVeryLongUnbrokenFirstNameForTheLaptopNavigation Test';
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.route('**/api/auth/session', route => route.fulfill({ json: {
    authenticated: true, csrfToken: 'test-only', user: { id: 17, name, email: 'buyer@example.test', role: 'buyer' },
  } }));
  await visit(page, '/');
  const trigger = page.locator('.desktop-profile-dropdown .profile-btn');
  await expect(trigger).toBeVisible();
  await expect(trigger.locator('.user-name')).toHaveCount(0);
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.desktop-profile-dropdown .dropdown-name')).toHaveText(name);
});

test('page backgrounds extend beneath the wave instead of restarting as a straight line', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  const pages = [
    ['/services', '.services-marketplace-hero'],
    ['/findit', '.findit-page'],
    ['/courses', '.courses-page'],
    ['/food-market', '.mida-page'],
    ['/help', '.help-hero'],
    ['/contact', '.contact-hero'],
    ['/pricing', '.fees-hero'],
    ['/privacy', '.privacy-hero'],
    ['/terms', '.terms-hero'],
    ['/seller-guidelines', '.seller-guide-hero'],
  ];
  for (const [route, selector] of pages) {
    await visit(page, route);
    const surface = page.locator(selector);
    await expect(surface.getByRole('heading', { level: 1 })).toBeVisible();
    const { top, border, cutoff } = await surface.evaluate(element => {
      const main = element.closest('.app-main');
      return {
        top: element.getBoundingClientRect().top,
        border: parseFloat(getComputedStyle(element).borderBlockStartWidth),
        cutoff: main.getBoundingClientRect().top + parseFloat(getComputedStyle(main).paddingTop),
      };
    });
    expect(border, route).toBeGreaterThanOrEqual(20);
    expect(Math.abs(top + border - cutoff), route).toBeLessThan(1);
    expect(top, route).toBeLessThan(cutoff - 20);

    if (route === '/seller-guidelines') {
      // A dark hero under a light navbar makes the old horizontal edge easy
      // to detect. Sample the actual pixels, away from text and the wave.
      const image = await page.screenshot({ clip: { x: 2, y: Math.round(cutoff) - 2, width: 8, height: 5 } });
      const jump = await page.evaluate(async data => {
        const png = new Image();
        png.src = 'data:image/png;base64,' + data;
        await png.decode();
        const canvas = document.createElement('canvas');
        canvas.width = png.width;
        canvas.height = png.height;
        const context = canvas.getContext('2d');
        context.drawImage(png, 0, 0);
        const levels = Array.from({ length: png.height }, (_, y) => {
          const row = context.getImageData(0, y, png.width, 1).data;
          let sum = 0;
          for (let i = 0; i < row.length; i += 4) sum += (row[i] + row[i + 1] + row[i + 2]) / 3;
          return sum / png.width;
        });
        return Math.max(...levels.slice(1).map((level, y) => Math.abs(level - levels[y])));
      }, image.toString('base64'));
      expect(jump).toBeLessThan(20);
    }
  }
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

for (const [locale, width, height] of [['en', 360, 780], ['ar', 390, 844], ['fr', 820, 1180], ['en', 1440, 900]]) {
  test(`marketplace layout stays usable at ${width}px in ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(language => localStorage.setItem('rifkando_language', language), locale);
    const product = { id: 7, title: 'منتج rifKANDO mobile fixture with a longer listing title', price: 80, old_price: 80, stock: 4, condition: 'new', seller_id: 22, media: [] };
    const catalogRequests = [];
    await page.route('**/api/products**', route => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/products/7') return route.fulfill({ json: { product } });
      if (url.pathname === '/api/products/7/reviews') return route.fulfill({ json: { reviews: [] } });
      catalogRequests.push(Object.fromEntries(url.searchParams));
      return route.fulfill({ json: { products: [product], pagination: { total: 1, totalPages: 1 } } });
    });
    const assertFits = async () => {
      await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    };

    await visit(page, '/');
    await expect(page.locator('.home-page .hero-title')).toBeVisible();
    if (locale === 'ar') await expect(page.locator('.hero-title')).toContainText('اعثر');
    await expect(page.locator('.home-findit-link')).toHaveAttribute('href', '/findit');
    await expect(page.locator('.home-page .featured-grid .card')).toBeVisible();
    await assertFits();
    await expectSharedWaveEdges(page, { home: true });
    await expect(page.locator('.home-page .cta-section .surface-wave-edge--cta')).toHaveAttribute('aria-hidden', 'true');
    if (width < 640) {
      const menu = page.locator('.mobile-menu-btn');
      await menu.click();
      await expect(page.locator('#mobile-navigation')).toBeVisible();
      await menu.click();
      await expect(page.locator('#mobile-navigation')).toHaveCount(0);
    }

    await visit(page, '/products');
    await expectSharedWaveEdges(page);
    const card = page.locator('.product-card').first();
    await expect(card).toBeVisible();
    await expect(card.locator('.old-price')).toHaveCount(0);
    expect((await card.boundingBox()).y).toBeLessThan(height);
    const filters = page.locator('.filters-toggle');
    await expect(filters).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#product-filter-fields')).toBeHidden();
    await filters.click();
    const city = page.locator('#product-filter-fields input[list]');
    await city.fill('Nador');
    await city.press('Enter');
    await expect.poll(() => catalogRequests.some(params => params.city === 'Nador')).toBe(true);
    await expect(filters).toHaveAttribute('aria-expanded', 'true');
    await expect(city).toHaveValue('Nador');
    await expect(card).toBeVisible();
    await assertFits();

    await visit(page, '/product/7');
    await expect(page.locator('.product-info h1')).toContainText(product.title);
    const price = page.locator('.product-purchase-panel .current-price');
    await expect(page.locator('.product-purchase-panel .old-price')).toHaveCount(0);
    const seller = page.locator('.product-seller-card');
    expect((await price.boundingBox()).y).toBeLessThan((await seller.boundingBox()).y);
    await page.locator('.quantity-selector button').last().click();
    await expect(page.locator('.quantity-value')).toHaveText('2');
    if (width < 640) await expect(page.locator('.mobile-purchase-bar button')).toBeVisible();
    await assertFits();

    const publicPages = [['/findit', '.findit-page'], ['/services', '.services-marketplace-page'], ['/courses', '.courses-page'], ['/food-market', '.mida-page'], ['/help', '.help-page']];
    if (width < 640) publicPages.push(['/contact', '.contact-page-redesign'], ['/pricing', '.fees-page'], ['/terms', '.terms-page'], ['/privacy', '.privacy-page'], ['/seller-guidelines', '.seller-guide-page']);
    for (const [path, section] of publicPages) {
      await visit(page, path);
      await expect(page.locator(`${section} h1`)).toBeVisible();
      await assertFits();
      await expectSharedWaveEdges(page);
    }
  });
}

test('mobile users can save and remove a search beside the product results', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.route('**/api/auth/session', route => route.fulfill({ json: {
    authenticated: true, csrfToken: 'test-only', user: { id: 17, name: 'Test Buyer', role: 'buyer' },
  } }));
  await page.route('**/api/products**', route => route.fulfill({ json: {
    success: true, products: [{ id: 7, title: 'Test lamp', price: 80, stock: 2 }],
    pagination: { total: 1, totalPages: 1 },
  } }));
  let saved;
  let removed = false;
  await page.route('**/api/product-searches', route => {
    if (route.request().method() !== 'POST') return route.fulfill({ json: { searches: [] } });
    saved = route.request().postDataJSON();
    return route.fulfill({ json: { search: { id: 71, filters: saved.filters } } });
  });
  await page.route('**/api/product-searches/71', route => {
    removed = route.request().method() === 'DELETE';
    return route.fulfill({ json: { success: true } });
  });
  await visit(page, '/products');
  const toolbar = page.locator('.catalog-results-toolbar');
  await expect(toolbar).toBeVisible();
  await expect(toolbar.getByRole('button', { name: 'Save this search' })).toHaveCount(0);
  const search = page.locator('.product-search-input');
  await search.fill('lamp');
  await search.press('Enter');
  await toolbar.getByRole('button', { name: 'Save this search' }).click();
  const list = page.locator('.saved-search-panel');
  await expect(list).toBeVisible();
  expect(saved).toMatchObject({ filters: { search: 'lamp', section: 'products' } });
  await list.locator('summary').click();
  await expect(list.getByText('lamp', { exact: true })).toBeVisible();
  await list.getByRole('button', { name: 'Remove saved search' }).click();
  await expect(list).toHaveCount(0);
  expect(removed).toBe(true);
});

for (const width of [375, 820, 1440]) {
test('smart search keyboard and section links at ' + width, async ({page}) => {
  await page.route('**/api/marketplace-search**', route => route.fulfill({json:{
    success:true,items:[{section:'services',title:'Wedding photographer',id:42,price:500}],
    pagination:{total:1,totalPages:1}
  }}));
    await page.setViewportSize({width,height:860});
    await visit(page,'/');
    await expect(page.locator('.home-page')).toBeVisible();
    const input=page.locator('.rk-search:visible input').first();
    await input.fill('camera');
    const option=page.getByRole('option',{name:/Wedding photographer/});
    await expect(option).toBeVisible();
    await input.press('ArrowDown');
    await expect(option).toHaveAttribute('aria-selected','true');
    await input.press('Escape');
    await expect(option).toBeHidden();
    await input.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=camera/);
    await expect(page.locator('.rk-results')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.catalog-discovery__card')).toHaveAttribute('href','/service/42');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
}

test('global search uses server pagination and offers FINDit only for a valid zero-result response', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const requests = [];
  await page.route('**/api/marketplace-search**', route => {
    const params = new URL(route.request().url()).searchParams;
    const query = params.get('search');
    if (query) requests.push({ query, page: params.get('page'), sort: params.get('sortBy') });
    if (query === 'offline') return route.fulfill({ status: 503, json: { error: 'Unavailable' } });
    if (query === 'cached empty') return route.fulfill({ headers: { 'x-rifkando-catalog-source': 'catalog-snapshot' },
      json: { success:true, items: [], pagination: { total: 0, totalPages: 1 } } });
    const second = params.get('page') === '2';
    const products = query === 'huile d’olive' ? [{ id: second ? 82 : 81, section:'products', title: second ? 'Deuxième annonce' : 'Huile d’olive locale', price: 60 }] : [];
    return route.fulfill({ json: { success: true, items:products, pagination: { total: products.length ? 21 : 0, totalPages: products.length ? 2 : 1 } } });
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
  await input.fill('cached empty');
  await input.press('Enter');
  await expect(page.locator('.service-unavailable')).toBeVisible();
  await expect(page.locator('.catalog-search-empty')).toHaveCount(0);
  await input.fill('unlisted item');
  await input.press('Enter');
  const cta = page.locator('.catalog-search-empty a');
  await expect(cta).toHaveAttribute('href', '/findit/dashboard?compose=1&title=unlisted+item');
  await cta.click();
  await expect(page).toHaveURL(/\/login\?next=/);
  const resumePath = new URL(page.url()).searchParams.get('next');
  expect(resumePath).toBe('/findit/dashboard?compose=1&title=unlisted+item');
  await page.locator('.auth-card a').click();
  await expect(page).toHaveURL(/\/register\?next=/);
  expect(new URL(page.url()).searchParams.get('next')).toBe(resumePath);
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
  const cta = page.locator('.catalog-search-empty a');
  await expect(cta).toBeVisible();
  const draftUrl = new URL(await cta.getAttribute('href'), page.url());
  expect(draftUrl.pathname).toBe('/findit/dashboard');
  expect(draftUrl.searchParams.get('title')).toBe('زيت الزيتون');
  expect(draftUrl.searchParams.get('category')).toBe('Food & Local Products');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(queries).toEqual(['زيت الزيتون']);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('signed-in buyer reviews and edits a Food Market draft before publishing', async ({ page }) => {
  await page.route('**/api/auth/session', route => route.fulfill({ json: { authenticated: true, user: { id: 7, name: 'Buyer', role: 'buyer' }, csrfToken: 'test' } }));
  await page.route('**/api/findit/my-requests', route => route.fulfill({ json: { requests: [] } }));
  const submissions = [];
  await page.route('**/api/findit/requests', route => {
    submissions.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: { request: { id: 17, status: 'active', ...submissions[0] } } });
  });
  await visit(page, '/findit/dashboard?compose=1&title=Local+honey&city=Nador&category=Food+%26+Local+Products');
  const form = page.locator('.findit-request-form');
  await expect(form.locator('[name="title"]')).toHaveValue('Local honey');
  await expect(form.locator('[name="city"]')).toHaveValue('Nador');
  await expect(form.locator('[name="category"]')).toHaveValue('Food & Local Products');
  expect(submissions).toEqual([]);
  await form.locator('[name="title"]').fill('Local mountain honey');
  await form.locator('[name="description"]').fill('Looking for two jars for pickup.');
  await form.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/findit\/dashboard$/);
  await expect(page.locator('.findit-my-request').getByRole('heading', { name: 'Local mountain honey' })).toBeVisible();
  expect(submissions).toHaveLength(1);
  expect(submissions[0]).toMatchObject({ title: 'Local mountain honey', city: 'Nador', category: 'Food & Local Products' });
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

test('Trust Center explains the five sections and switches to French and Arabic on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await visit(page, '/');
  await page.locator('footer').getByRole('link', { name: 'Trust Center' }).click();
  await expect(page).toHaveURL(/\/trust$/);
  const center = page.locator('.trust-center');
  await expect(center.getByRole('heading', { name: 'Trust Center', exact: true })).toBeVisible();
  await expect(center).toContainText(/does not mean rifKANDO checked the seller’s identity/);
  await expect(center.locator('h3 > a')).toHaveCount(5);
  for (const path of ['products', 'food-market', 'findit', 'services', 'courses', 'contact', 'seller-guidelines']) {
    await expect(center.locator(`a[href="/${path}"]`)).toHaveCount(1);
  }
  const languages = page.locator('.mobile-language-trigger');
  await languages.click();
  await page.getByRole('button', { name: 'Français', exact: true }).click();
  await expect(center.getByRole('heading', { name: 'Centre de confiance', exact: true })).toBeVisible();
  await languages.click();
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  await expect(center).toHaveAttribute('dir', 'rtl');
  await expect(center.getByRole('heading', { name: 'مركز الثقة', exact: true })).toBeVisible();
  expect(await center.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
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

  const languages = page.locator('.mobile-language-trigger');
  await languages.click();
  await page.getByRole('button', { name: 'Français', exact: true }).click();
  await expect(assistant.getByRole('heading', { name: 'Interrogez rifKANDO' })).toBeVisible();
  await input.fill('Quels sont les frais de livraison ?');
  await input.press('Enter');
  await expect(answer).toContainText('Paiement à la livraison');

  await languages.click();
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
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
