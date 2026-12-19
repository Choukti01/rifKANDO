import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './cloudflareWorker';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Cloudflare Worker catalog snapshot route', () => {
  it('redirects the root domain to the secure canonical storefront', async () => {
    const assetsFetch = vi.fn();

    const response = await worker.fetch(
      new Request('http://rifkando.com/products?condition=new'),
      { ASSETS: { fetch: assetsFetch } },
    );

    expect(response.status).toBe(301);
    expect(response.headers.get('location')).toBe('https://www.rifkando.com/products?condition=new');
    expect(assetsFetch).not.toHaveBeenCalled();
  });

  it('proxies the snapshot before static-asset routing', async () => {
    const upstreamFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ schemaVersion: 1 }), {
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      status: 200,
    }));
    const assetsFetch = vi.fn();
    vi.stubGlobal('fetch', upstreamFetch);

    const response = await worker.fetch(
      new Request('https://www.rifkando.com/catalog/latest.json'),
      { ASSETS: { fetch: assetsFetch } },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    await expect(response.json()).resolves.toEqual({ schemaVersion: 1 });
    expect(upstreamFetch).toHaveBeenCalledOnce();
    expect(assetsFetch).not.toHaveBeenCalled();
  });

  it('serves a canonical sitemap even while the catalogue API is unavailable', async () => {
    const upstreamFetch = vi.fn().mockRejectedValue(new Error('offline'));
    const assetsFetch = vi.fn();
    vi.stubGlobal('fetch', upstreamFetch);

    const response = await worker.fetch(
      new Request('https://www.rifkando.com/sitemap.xml'),
      { ASSETS: { fetch: assetsFetch } },
    );

    const sitemap = await response.text();
    expect(response.headers.get('content-type')).toContain('application/xml');
    expect(response.headers.get('cache-control')).toBe('no-store');
    for(const {path} of sectionRoutes) expect(sitemap).toContain('<loc>https://www.rifkando.com'+path+'</loc>');
    expect(sitemap).toContain('<loc>https://www.rifkando.com/products</loc>');
    expect(sitemap).toContain('<loc>https://www.rifkando.com/findit</loc>');
    expect(sitemap).toContain('<loc>https://www.rifkando.com/services</loc>');
    expect(sitemap).toContain('<loc>https://www.rifkando.com/courses</loc>');
    expect(sitemap).toContain('<loc>https://www.rifkando.com/food-market</loc>');
    expect(sitemap).toContain('<loc>https://www.rifkando.com/en/marketplace-guide</loc>');
    expect(sitemap).toContain('<loc>https://www.rifkando.com/fr/guide-marketplace</loc>');
    expect(sitemap).toContain('<loc>https://www.rifkando.com/ar/marketplace-guide</loc>');
    expect(sitemap).not.toContain('/login</loc>');
    expect(assetsFetch).not.toHaveBeenCalled();
  });

  it('adds distinct valid listing URLs from Products and Food Market', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => Response.json({
      products: new URL(url).searchParams.get('section') === 'mida'
        ? [{ id: 4 }, { id: 8 }, { id: 'invalid' }]
        : [{ id: 4, updated_at: '2026-12-01T09:00:00Z' }],
    })));
    const response = await worker.fetch(new Request('https://www.rifkando.com/sitemap.xml'), {});
    const sitemap = await response.text();
    expect(sitemap.split('/product/4</loc>')).toHaveLength(2);
    expect(sitemap).toContain('/product/4</loc><lastmod>2026-12-01</lastmod>');
    expect(sitemap).toContain('/product/8</loc>');
    expect(sitemap).not.toContain('/product/invalid');
  });

  it('adds a noindex header to private app pages', async () => {
    const response = await worker.fetch(
      new Request('https://www.rifkando.com/checkout', { headers: { Accept: 'text/html' } }),
      { ASSETS: { fetch: vi.fn().mockResolvedValue(new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } })) } },
    );

    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow, noarchive');
  });

  it('writes route-specific metadata into public HTML before React loads', async () => {
    const document = '<!doctype html><html><head><meta name="description" content="old"><link rel="canonical" href="https://www.rifkando.com/"><meta property="og:url" content="https://www.rifkando.com/"><title>old</title></head><body><div id="root"></div></body></html>';
    const response = await worker.fetch(
      new Request('https://www.rifkando.com/products', { headers: { Accept: 'text/html' } }),
      { ASSETS: { fetch: vi.fn().mockResolvedValue(new Response(document, { headers: { 'Content-Type': 'text/html' } })) } },
    );

    const html = await response.text();
    expect(html).toContain('<title>Products in Morocco | New, Used as New and Joutiya | rifKANDO</title>');
    expect(html).toContain('<link rel="canonical" href="https://www.rifkando.com/products" />');
    expect(html).toContain('name="robots" content="index,follow,max-image-preview:large"');
    expect(html.split('property="og:url"')).toHaveLength(2);
    expect(html).toContain('Buy and sell products in Morocco</h1>');
    expect(html).toContain('<a href="/food-market">Food Market</a>');
    expect(html).toContain('<a href="/courses">Courses</a>');
    expect(response.headers.get('cache-control')).toBe('no-store, max-age=0');
  });

  it.each([
    ['/', 'rifKANDO | Moroccan Marketplace for Buying and Selling', 'rifKANDO, a marketplace built in Morocco'],
    ['/courses', 'Online Courses from Moroccan Instructors | rifKANDO', 'Explore online courses on rifKANDO'],
    ['/food-market', 'Local Food Market in Morocco | rifKANDO', 'Discover local food in Morocco'],
  ])('serves a distinct indexable document for %s', async (path, title, heading) => {
    const document = '<!doctype html><html><head><meta name="description" content="old"><link rel="canonical" href="/"><title>old</title></head><body><div id="root"></div></body></html>';
    const response = await worker.fetch(
      new Request(`https://www.rifkando.com${path}`, { headers: { Accept: '*/*', 'User-Agent': 'OAI-SearchBot' } }),
      { ASSETS: { fetch: vi.fn().mockResolvedValue(new Response(document, { headers: { 'Content-Type': 'text/html' } })) } },
    );
    const html = await response.text();
    expect(html).toContain(`<title>${title}</title>`);
    expect(html).toContain(`${heading}</h1>`);
    expect(html).toContain(`rel="canonical" href="https://www.rifkando.com${path}"`);
    expect(html).toContain('name="robots" content="index,follow,max-image-preview:large"');
  });

  it('writes service marketplace metadata into its public page', async () => {
    const document = '<!doctype html><html><head><meta name="description" content="old"><link rel="canonical" href="https://www.rifkando.com/"><title>old</title></head><body><div id="root"></div></body></html>';
    const response = await worker.fetch(
      new Request('https://www.rifkando.com/services', { headers: { Accept: 'text/html' } }),
      { ASSETS: { fetch: vi.fn().mockResolvedValue(new Response(document, { headers: { 'Content-Type': 'text/html' } })) } },
    );

    await expect(response.text()).resolves.toContain('<title>Professional Services in Morocco | rifKANDO</title>');
  });

  it('serves the application shell when Assets redirects a browser deep link', async () => {
    const document = '<!doctype html><html><head><meta name="description" content="old"><link rel="canonical" href="https://www.rifkando.com/"><title>old</title></head><body><div id="root"></div></body></html>';
    const assetsFetch = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 307, headers: { Location: '/' } }))
      .mockResolvedValueOnce(new Response(document, { headers: { 'Content-Type': 'text/html' } }));

    const response = await worker.fetch(
      new Request('https://www.rifkando.com/products', { headers: { Accept: 'text/html' } }),
      { ASSETS: { fetch: assetsFetch } },
    );

    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toContain('<title>Products in Morocco | New, Used as New and Joutiya | rifKANDO</title>');
    expect(assetsFetch).toHaveBeenCalledTimes(2);
  });

  it('does not replace a missing JavaScript asset with an HTML page', async () => {
    const assetsFetch = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
    const response = await worker.fetch(
      new Request('https://www.rifkando.com/assets/missing.js', { headers: { Accept: '*/*' } }),
      { ASSETS: { fetch: assetsFetch } },
    );

    expect(response.status).toBe(404);
    expect(assetsFetch).toHaveBeenCalledOnce();
  });

  it('removes the legacy service worker once for a browser navigation', async () => {
    const response = await worker.fetch(
      new Request('https://www.rifkando.com/', { headers: { Accept: 'text/html' } }),
      { ASSETS: { fetch: vi.fn().mockResolvedValue(new Response('<!doctype html>', { status: 200 })) } },
    );

    expect(response.headers.get('clear-site-data')).toBe('"storage"');
    expect(response.headers.get('set-cookie')).toContain('rifkando_sw_recovery=1');
  });
});

import { localPath, sectionRoutes } from './components/seo/sectionLocales';
it.each(sectionRoutes)('serves localized section $path before JavaScript',async ({path,lang,paths})=>{
  const origin='https://www.rifkando.com';
  const shell='<html lang="en"><head><title>Home</title><meta name="description"><link rel="canonical"></head><body><div id="root"></div></body></html>';
  const response=await worker.fetch(new Request(origin+path+'?utm_source=test'),{
    ASSETS:{fetch:async()=>new Response(shell,{headers:{'Content-Type':'text/html'}})}
  });
  const html=await response.text();
  expect(html).toContain(`<html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}">`);
  expect(html).toContain(`rel="canonical" href="${origin+path}"`);
  expect(html.match(/<h1\b/g)).toHaveLength(1);
  expect(html).toContain('"@type":"CollectionPage"');
  for(const [code,url] of Object.entries({...paths,'x-default':paths.en})){
    expect(html).toContain(`hreflang="${code}" href="${origin+url}"`);
  }
});

describe('localized marketplace guides', () => {
  const pages = [
    ['en', 'ltr', '/en/marketplace-guide', 'Where to start'],
    ['fr', 'ltr', '/fr/guide-marketplace', 'Par où commencer ?'],
    ['ar', 'rtl', '/ar/marketplace-guide', 'من أين تبدأ؟'],
  ];

  it.each(pages)('serves full %s content and links to every language and marketplace section', async (language, direction, path, heading) => {
    const response = await worker.fetch(new Request(`https://www.rifkando.com${path}`), {});
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    const html = await response.text();
    expect(html).toContain(`<html lang="${language}" dir="${direction}">`);
    expect(html).toContain(`<h2>${heading}</h2>`);
    expect(html).toContain(language === 'ar' ? 'كاسيطا' : 'Kassita');
    expect(html).toContain(`rel="canonical" href="https://www.rifkando.com${path}"`);
    for (const [alternate, , alternatePath] of pages) {
      expect(html).toContain(`hreflang="${alternate}" href="https://www.rifkando.com${alternatePath}"`);
    }
    expect(html).toContain('hreflang="x-default" href="https://www.rifkando.com/en/marketplace-guide"');
    for (const section of ['products', 'food-market', 'services', 'courses', 'findit']) {
      expect(html).toContain(`href="${localPath('/'+section,language)}"`);
    }
    expect(html.match(/<article>/g)).toHaveLength(5);
    expect(html).not.toContain('<script');
  });

  it('keeps the founding location in structured data without showing the origin sentence on the homepage', async () => {
    const shell = '<html><head><title>rifKANDO</title></head><body><div id="root"></div></body></html>';
    const response = await worker.fetch(new Request('https://www.rifkando.com/'), {
      ASSETS: { fetch: vi.fn().mockResolvedValue(new Response(shell, { headers: { 'Content-Type': 'text/html' } })) },
    });
    const html = await response.text();
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    expect(html).not.toContain('Founded in Kassita,');
    expect(html).toContain('Marketplace guide:');
    expect(schema[0].foundingLocation).toEqual({ '@type': 'Place', name: 'Kassita, Rif, Morocco' });
    expect(schema[0]).not.toHaveProperty('address');
    expect(schema[0]).not.toHaveProperty('geo');
  });

  it('supports HEAD and redirects trailing-slash variants', async () => {
    const response = await worker.fetch(new Request('https://www.rifkando.com/fr/guide-marketplace', { method: 'HEAD' }), {});
    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe('');
    const redirect = await worker.fetch(new Request('https://www.rifkando.com/fr/guide-marketplace/?ref=test'), {});
    expect(redirect.status).toBe(301);
    expect(redirect.headers.get('location')).toBe('https://www.rifkando.com/fr/guide-marketplace?ref=test');
  });
});
