import { expect, test } from '@playwright/test';

const product = { id: 21, title: 'Local lamp', price: 120, stock: 1, seller_id: 22, seller_name: 'Sample Seller', condition: 'new', media: [] };

async function setup(page, startingStep, language = 'en') {
  let step = startingStep;
  let user = { id: 7, name: 'Sara Test', role: 'buyer' };
  const tips = [];
  const changes = [];
  const writes = [];
  await page.addInitScript(locale => localStorage.setItem('rifkando_language', locale), language);
  await page.route(/^https:\/\/(?:accounts\.google\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, route => route.abort());
  await page.route('**/health', route => route.fulfill({ json: { status: 'ok' } }));
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (path === '/api/onboarding') {
      if (method === 'POST') {
        const change = route.request().postDataJSON();
        changes.push(change);
        if (change.action === 'restart') { step = 'welcome'; tips.length = 0; }
        if (change.action === 'skip') step = 'skipped';
        if (change.action === 'choose') step = { explore: 'explore_search', sell: 'sell_setup', find: 'find_describe' }[change.choice];
        if (change.action === 'advance') step = { explore_search: 'explore_listing', sell_setup: 'sell_create', sell_create: 'sell_preview', find_describe: 'find_offers', find_offers: 'find_done', sell_manage: 'sell_done' }[step];
        if (change.action === 'viewed_listing') step = 'explore_done';
        if (change.action === 'created') step = 'sell_manage';
        if (change.action === 'tip') tips.push(change.tip);
      }
      return route.fulfill({ json: { progress: step ? { step, tips } : null } });
    }
    if (path === '/api/auth/session') return route.fulfill({ json: { authenticated: true, user, csrfToken: 'test-csrf' } });
    if (path === '/api/users/update-seller-type') {
      user = { ...user, role: 'seller', seller_type: route.request().postDataJSON().sellerType };
      return route.fulfill({ json: { success: true, user, data: { user } } });
    }
    if (method === 'POST' && ['/api/courses', '/api/products', '/api/services', '/api/findit/requests'].includes(path)) writes.push(path);
    if (path === '/api/courses' && method === 'POST') return route.fulfill({ json: { success: true, course: { id: 41, title: 'First lesson' } } });
    if (path === '/api/courses/41') return route.fulfill({ json: { course: { id: 41, title: 'First lesson', lessons: [] } } });
    if (path === '/api/products') return route.fulfill({ json: { products: [product], pagination: { total: 1, totalPages: 1 } } });
    if (path === '/api/products/21') return route.fulfill({ json: { product } });
    return route.fulfill({ json: { requests: [], courses: [], services: [], products: [], orders: [], pagination: { total: 0, totalPages: 1 } } });
  });
  return { changes, writes };
}

test('welcome is skippable across visits and a returning user may restart it from Help', async ({ page }) => {
  const { changes } = await setup(page, 'welcome');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome to rifKANDO, Sara' })).toBeVisible();
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await expect(page.locator('.rif-guide--welcome')).toHaveCount(0);
  await page.goto('/help');
  await expect(page.getByRole('button', { name: 'Open the rifKANDO guide' })).toBeVisible();
  await expect(page.locator('.rif-guide--welcome')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open the rifKANDO guide' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to rifKANDO, Sara' })).toBeFocused();
  expect(changes.map(change => change.action)).toEqual(['skip', 'restart']);
});

test('existing accounts get no automatic tour', async ({ page }) => {
  const { changes } = await setup(page, null);
  await page.goto('/products');
  await expect(page.getByRole('heading', { name: 'Local lamp' })).toBeVisible();
  await expect(page.locator('.rif-guide')).toHaveCount(0);
  expect(changes).toEqual([]);
});

test('Explore puts one prompt next to the relevant controls and records optional sections separately', async ({ page }) => {
  await setup(page, 'welcome');
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore the marketplace' }).click();
  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByRole('heading', { name: 'Start with a search' })).toBeVisible();
  await page.getByRole('button', { name: 'Show me what to look for' }).click();
  await expect(page.locator('#guide-product-results')).toBeFocused();
  await page.goto('/product/21');
  await expect(page.getByRole('heading', { name: 'Take a closer look' })).toBeVisible();
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.goto('/food-market');
  await expect(page.getByRole('heading', { name: 'Explore local food' })).toBeVisible();
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.getByRole('heading', { name: 'Explore local food' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Explore local food' })).toHaveCount(0);
});

test('Arabic mobile FINDiT guide shows the form and offer area without publishing', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const { writes } = await setup(page, 'welcome', 'ar');
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByRole('button', { name: 'ابحث عن شيء محدد' }).click();
  await expect(page).toHaveURL(/\/findit\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'صِف ما تبحث عنه' })).toBeVisible();
  await page.getByRole('button', { name: 'أرني أين تظهر العروض' }).click();
  await expect(page.locator('#guide-findit-offers')).toBeFocused();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  expect(writes).toEqual([]);
});

test('French onboarding fits a tablet and can be dismissed without navigating', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await setup(page, 'welcome', 'fr');
  await page.goto('/food-market');
  await expect(page.getByRole('heading', { name: 'Bienvenue sur rifKANDO, Sara' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(820);
  await page.getByRole('button', { name: 'Passer pour le moment' }).click();
  await expect(page.locator('.rif-guide--welcome')).toHaveCount(0);
  await expect(page).toHaveURL(/\/food-market$/);
});

test('seller onboarding guides review, then shows next steps only after publishing', async ({ page }) => {
  const { writes } = await setup(page, 'welcome');
  await page.goto('/');
  await page.getByRole('button', { name: 'Start selling' }).click();
  await expect(page.getByRole('heading', { name: 'Choose how you want to sell' })).toBeVisible();
  await page.getByRole('radio', { name: /Course Instructor/ }).click();
  await page.getByRole('button', { name: /Continue as Course Instructor/ }).click();
  await page.getByRole('link', { name: 'Open listing editor' }).click();
  await expect(page).toHaveURL(/\/seller\/dashboard\/courses\/add$/);
  await page.locator('input[name="title"]').fill('First lesson');
  await page.getByRole('button', { name: 'Show me the review step' }).click();
  await page.getByText('Preview before publishing', { exact: true }).click();
  await expect(page.locator('.rif-guide__preview strong')).toHaveText('First lesson');
  expect(writes).toEqual([]);
  await page.locator('textarea[name="description"]').fill('A course about the basics of photography.');
  await page.locator('input[name="duration"]').fill('2');
  await page.locator('input[name="price"]').fill('100');
  await page.getByRole('button', { name: 'Create course and add lessons' }).click();
  await expect(page).toHaveURL(/\/seller\/dashboard\/courses\/41\/lessons/);
  await expect(page.getByRole('heading', { name: 'Add your first lesson' })).toBeVisible();
  expect(writes).toEqual(['/api/courses']);
});
