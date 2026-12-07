import { devices, expect, test } from '@playwright/test';

test.use({ ...devices['Pixel 7'], defaultBrowserType: 'chromium', serviceWorkers: 'block' });

const product = {
  id: 7, title: 'Mobile fixture listing', description: 'A marketplace test listing.',
  price: 80, stock: 4, condition: 'new', seller_id: 22, media: [],
};

for (const [path, ready] of [
  ['/products', page => page.getByText(product.title, { exact: true })],
  ['/product/7', page => page.getByRole('heading', { name: product.title })],
  ['/checkout', page => page.locator('#checkout-address')],
]) {
  test(`cold mobile navigation: ${path}`, async ({ page, context }) => {
    const client = await context.newCDPSession(page);
    await client.send('Network.enable');
    await client.send('Network.setCacheDisabled', { cacheDisabled: true });
    await client.send('Network.emulateNetworkConditions', {
      offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750,
    });
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    let reviewRequested = false;
    let finishReview;
    let reviewPending;
    if (path === '/product/7') {
      reviewPending = new Promise(resolve => { finishReview = resolve; });
    }
    let googleRequests = 0;
    await page.route(/^https:\/\//, route => {
      if (new URL(route.request().url()).hostname === 'accounts.google.com') googleRequests += 1;
      return route.abort();
    });
    await page.route('**/health', route => route.fulfill({ json: { status: 'ok' } }));
    await page.route('**/api/**', async route => {
      const endpoint = new URL(route.request().url()).pathname;
      if (endpoint === '/api/products') return route.fulfill({ json: { products: [product], pagination: { total: 1, totalPages: 1 } } });
      if (endpoint === '/api/products/7') return route.fulfill({ json: { product } });
      if (endpoint === '/api/products/7/reviews') {
        reviewRequested = true;
        await reviewPending;
        return route.fulfill({ json: { reviews: [{
          id: 33, user_name: 'Test reviewer', rating: 5, created_at: '2026-12-07T12:00:00Z',
        }] } });
      }
      if (endpoint === '/api/auth/session' && path === '/checkout') {
        return route.fulfill({ json: { authenticated: true, csrfToken: 'test-only', user: { id: 17, name: 'Test Buyer', role: 'buyer' } } });
      }
      if (endpoint.startsWith('/api/auth/')) return route.fulfill({ status: 401, json: {} });
      if (endpoint === '/api/cart') return route.fulfill({ json: { cart: [{ product_id: 7, title: product.title, price: 80, quantity: 1 }] } });
      return route.fulfill({ json: {} });
    });

    try {
      await page.goto(path, { waitUntil: 'commit' });
      await expect(ready(page)).toBeVisible({ timeout: 15_000 });
      const readyMs = await page.evaluate(() => Math.round(performance.now()));
      const logo = page.locator('.brand-lockup-image');
      await expect.poll(() => logo.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
      const logoBytes = await logo.evaluate(img => performance.getEntriesByName(img.currentSrc)[0].encodedBodySize);
      const entryBytes = await page.evaluate(() => {
        const entry = document.querySelector('script[type="module"][src]');
        return performance.getEntriesByName(entry?.src)[0]?.decodedBodySize ?? 0;
      });
      console.log(`${path}: content ready ${readyMs} ms, shared logo ${logoBytes} bytes, entry JS ${entryBytes} bytes`);

      expect(logoBytes).toBeGreaterThan(0);
      expect(logoBytes).toBeLessThan(30_000);
      expect(entryBytes).toBeGreaterThan(0);
      expect(entryBytes).toBeLessThan(610_000);
      expect(googleRequests).toBe(0);
      if (path === '/products') {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect(page.locator('.app-page-transition')).toHaveCSS('animation-name', 'none');
      }
      if (path === '/product/7') {
        await expect.poll(() => reviewRequested).toBe(true);
        await page.getByRole('tab', { name: /reviews/i }).click();
        await expect(page.locator('.reviews-list [role="status"]')).toBeVisible();
        finishReview();
        await expect(page.getByText('Test reviewer', { exact: true })).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    } finally {
      finishReview?.();
    }
  });
}

test('catalog defers off-screen photos and downloads video only when played', async ({ page, baseURL }) => {
  const webm = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const drawing = canvas.getContext('2d');
    const stream = canvas.captureStream(15);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
    const chunks = [];
    recorder.ondataavailable = event => chunks.push(event.data);
    const stopped = new Promise(resolve => { recorder.onstop = resolve; });
    recorder.start();
    let frame = 0;
    const timer = setInterval(() => {
      drawing.fillStyle = frame++ % 2 ? '#63b8f3' : '#0a1b35';
      drawing.fillRect(0, 0, 64, 64);
    }, 50);
    await new Promise(resolve => setTimeout(resolve, 400));
    clearInterval(timer);
    recorder.stop();
    await stopped;
    stream.getTracks().forEach(track => track.stop());
    return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
  });
  const photo = id => ({ id: 2 * id, media_type: 'image', media_url: `${baseURL}/test-media/photo-${id}.svg` });
  const clip = id => ({ id: 2 * id + 1, media_type: 'video', media_url: `${baseURL}/test-media/clip.webm` });
  const listings = Array.from({ length: 16 }, (_, index) => {
    const id = index + 1;
    return { ...product, id, title: `Media fixture ${id}`, media: id === 2 ? [clip(id)] : id === 1 ? [clip(id), photo(id)] : [photo(id)] };
  });
  const requestedMedia = [];
  await page.route(/^https:\/\//, route => route.abort());
  await page.route('**/health', route => route.fulfill({ json: { status: 'ok' } }));
  await page.route('**/test-media/*', route => {
    const { pathname } = new URL(route.request().url());
    requestedMedia.push(pathname);
    if (pathname.endsWith('.webm')) return route.fulfill({ contentType: 'video/webm', body: Buffer.from(webm) });
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120"><rect width="160" height="120" fill="#63b8f3"/></svg>',
    });
  });
  await page.route('**/api/**', route => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/api/products') return route.fulfill({ json: { products: listings, pagination: { total: listings.length, totalPages: 1 } } });
    if (pathname === '/api/products/1') return route.fulfill({ json: { product: listings[0] } });
    if (pathname.startsWith('/api/auth/')) return route.fulfill({ status: 401, json: {} });
    return route.fulfill({ json: {} });
  });

  await page.goto('/products');
  const firstCard = page.locator('.product-card').filter({ has: page.getByRole('heading', { name: 'Media fixture 1', exact: true }) });
  await expect.poll(() => firstCard.locator('img').evaluate(img => img.naturalWidth)).toBe(160);
  await expect(page.locator('.product-card video')).toHaveCount(0);
  const videoOnly = page.locator('.product-card').filter({ has: page.getByRole('heading', { name: 'Media fixture 2', exact: true }) });
  await expect(videoOnly.locator('.product-video-placeholder')).toBeVisible();
  const lastPhoto = page.locator('img[alt="Media fixture 16"]');
  await expect(lastPhoto).toHaveAttribute('loading', 'lazy');
  expect(requestedMedia).not.toContain('/test-media/photo-16.svg');
  expect(requestedMedia).not.toContain('/test-media/clip.webm');
  await lastPhoto.scrollIntoViewIfNeeded();
  await expect.poll(() => lastPhoto.evaluate(img => img.naturalWidth)).toBe(160);

  await firstCard.getByRole('button', { name: /media fixture 1/i }).first().click();
  const gallery = page.locator('.gallery-overlay');
  await expect(gallery.getByRole('button', { name: 'Play video' })).toBeVisible();
  expect(requestedMedia).not.toContain('/test-media/clip.webm');
  await gallery.getByRole('button', { name: 'Play video' }).click();
  await expect.poll(() => gallery.locator('video').evaluate(video => video.videoWidth)).toBe(64);
  await page.keyboard.press('Escape');
  await expect(gallery).toHaveCount(0);

  requestedMedia.length = 0;
  await page.goto('/product/1');
  await expect(page.locator('.main-image').getByRole('button', { name: 'Play video' })).toBeVisible();
  expect(requestedMedia).not.toContain('/test-media/clip.webm');
  await page.locator('.thumbnail-strip button').last().click();
  await expect(page.locator('.main-image img')).toHaveAttribute('fetchpriority', 'high');
  await page.locator('.thumbnail-strip button').first().click();
  await page.locator('.main-image').getByRole('button', { name: 'Play video' }).click();
  await expect.poll(() => page.locator('.main-image video').evaluate(video => video.videoWidth)).toBe(64);
});
