import { DEFAULT_SEO_IMAGE as DEFAULT_IMAGE, SEO_ORIGIN as CANONICAL_ORIGIN, getHomepageSchema } from './components/seo/seoConfig.js';
import {categoryLanguage,categoryPage,eligible,electronics,rifPage,rifPath,threshold} from './components/seo/discoveryHtml.js';
import { listingMetadata } from './components/seo/listingMetadata.js';
import { sectionFor, alternates, sectionSchema, localPath } from './components/seo/sectionLocales.js';
import { getStaticSeoPage, publicSeoPaths } from './components/seo/publicSeoPages.js';
import { getMarketplaceGuideHtml, marketplaceGuideLanguageLinks, marketplaceGuidePaths } from './components/seo/marketplaceGuideHtml.js';

const API_ORIGIN = 'https://api.rifkando.com/api';
const PUBLIC_CATALOG_SNAPSHOT_URL = 'https://media.rifkando.com/public/catalog/latest.json';
const SERVICE_WORKER_RECOVERY_COOKIE = 'rifkando_sw_recovery=1';

const PRIVATE_PATH_PREFIXES = [
  '/my-rifkando',
  '/admin', '/cart', '/checkout', '/favorites', '/findit/dashboard', '/login',
  '/messages', '/operations', '/orders', '/payment', '/register', '/search', '/seller', '/settings', '/discover',
];

const normalisePath = (path = '/') => (path === '/' ? '/' : path.replace(/\/+$/, ''));
const isPrivatePath = (path) => PRIVATE_PATH_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
const isHtmlNavigation = (request) => request.method === 'GET' && request.headers.get('accept')?.includes('text/html');
const isPageRequest = (request, path) => isHtmlNavigation(request) || (
  request.method === 'GET'
  && (!request.headers.has('accept') || request.headers.get('accept') === '*/*')
  && (getStaticSeoPage(path) || isPrivatePath(path) || /^\/(?:product|profile|course|service)\/[1-9]\d*$/.test(path))
);
const isSafeId = (value) => /^[1-9]\d*$/.test(String(value));
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const absoluteMediaUrl = (value) => {
  if (!value) return DEFAULT_IMAGE;
  if (/^https?:\/\//i.test(value)) return value;
  return `https://api.rifkando.com${value.startsWith('/') ? '' : '/'}${value}`;
};

const getJson = async (url, timeoutMs = 3500) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
};

const getPageMetadata = async (path) => {
  const staticMetadata = getStaticSeoPage(path);
  if (staticMetadata) {
    const schema = path === '/' ? getHomepageSchema(staticMetadata.description) : sectionSchema(path,staticMetadata);
    const heading = staticMetadata.heading || staticMetadata.title.split(' | ')[0];
    return { ...staticMetadata, heading, image: DEFAULT_IMAGE, type: 'website', schema };
  }

  const listing=path.match(/^\/(course|service)\/([1-9]\d*)$/);
  if (listing) {
    const [,kind,id]=listing;
    const payload=await getJson(`${API_ORIGIN}/${kind}s/${id}`);
    const meta=listingMetadata(kind,payload?.[kind]);
    if(meta?.path===path) return meta;
  }
  const productMatch = path.match(/^\/product\/([1-9]\d*)$/);
  if (productMatch) {
    const payload = await getJson(`${API_ORIGIN}/products/${productMatch[1]}`);
    const product = payload?.product;
    if (product && (!product.status || product.status==='published')) {
      const image = absoluteMediaUrl(product.media?.find((item) => item.media_type !== 'video')?.media_url || product.image);
      const price = Number(product.price ?? ((Number(product.price_minor) || 0) / 100));
      const description = String(product.description || `${product.title} available on rifKANDO.`).slice(0, 160);
      return {
        heading:product.title, title: `${product.title} | rifKANDO`, description, image, type: 'product',
        schema: [{
          '@context': 'https://schema.org', '@type': 'Product', name: product.title, description, image: [image],
          offers: {
            '@type': 'Offer', priceCurrency: 'MAD', price: String(price),
            availability: Number(product.stock) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            url: `${CANONICAL_ORIGIN}${path}`,
          },
        }],
      };
    }
  }

  const profileMatch = path.match(/^\/profile\/([1-9]\d*)$/);
  if (profileMatch) {
    const payload = await getJson(`${API_ORIGIN}/sellers/${profileMatch[1]}/storefront`);
    const seller = payload?.seller;
    if (seller) {
      const image = absoluteMediaUrl(seller.profilePicture);
      const description = String(seller.bio || `${seller.name} sells products on rifKANDO.`).replace(/\s+/g, ' ').trim().slice(0, 160);
      const reviewCount = Number(seller.reviewCount || 0);
      const person = {
        '@type': 'Person', name: seller.name, image,
        ...(seller.city || seller.country ? { address: { '@type': 'PostalAddress', addressLocality: seller.city || undefined, addressCountry: seller.country || 'Morocco' } } : {}),
        ...(reviewCount > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(seller.averageRating || 0).toFixed(1), reviewCount } } : {}),
      };
      return {
        heading:seller.name, title: `${seller.name} | rifKANDO Seller Storefront`, description, image, type: 'profile',
        schema: [{ '@context': 'https://schema.org', '@type': 'ProfilePage', name: `${seller.name} | rifKANDO seller storefront`, description, url: `${CANONICAL_ORIGIN}${path}`, mainEntity: person }],
      };
    }
  }
  return { title: 'rifKANDO | Marketplace from Morocco', description: 'Discover products, professional services, and FINDit requests on rifKANDO.', image: DEFAULT_IMAGE, type: 'website' };
};

const withCrawlerHeaders = (path, response) => {
  if (!isPrivatePath(path)) return response;
  const headers = new Headers(response.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return new Response(response.body, { headers, status: response.status, statusText: response.statusText });
};

// A readable starting point for everyone, including browsers without JS.
// React replaces this content when the application starts.
const staticPageBody = (path, metadata) => {
  if (!metadata.heading) return '';
  const lang = sectionFor(path)?.lang || 'en';
  const links = publicSeoPaths.filter((target) => target !== path && sectionFor(target)?.lang===lang)
    .map((target) => `<a href="${escapeHtml(target)}">${escapeHtml(getStaticSeoPage(target).label)}</a>`);
  const guideLinks = path === '/' ? `<p>Marketplace guide: ${marketplaceGuideLanguageLinks()}</p>` : '';
  return `<main class="mx-auto max-w-4xl px-5 py-10"><h1 class="text-3xl font-bold">${escapeHtml(metadata.heading)}</h1><p class="mt-3">${escapeHtml(metadata.description)}</p><nav aria-label="Marketplace sections" class="mt-4 flex flex-wrap gap-4">${links.join(' ')}</nav>${guideLinks}</main>`;
};

const applySeo = async (request, response, path) => {
  const contentType = response.headers.get('content-type') || '';
  if (!isPageRequest(request, path) || !contentType.includes('text/html')) return withCrawlerHeaders(path, response);

  const metadata = await getPageMetadata(path);
  const canonical = escapeHtml(`${CANONICAL_ORIGIN}${path}`);
  const robots = isPrivatePath(path) || (!getStaticSeoPage(path) && !metadata.heading) ? 'noindex,follow' : 'index,follow,max-image-preview:large';
  const schema = metadata.schema?.length ? `<script type="application/ld+json">${JSON.stringify(metadata.schema).replace(/</g, '\\u003c')}</script>` : '';
  const headMarkup = [
    ...alternates(path).map(([code,href])=>`<link data-section-lang rel="alternate" hreflang="${code}" href="${href}">`),
    `<meta name="robots" content="${robots}">`, `<meta property="og:title" content="${escapeHtml(metadata.title)}">`,
    `<meta property="og:description" content="${escapeHtml(metadata.description)}">`, `<meta property="og:type" content="${metadata.type}">`,
    `<meta property="og:url" content="${canonical}">`, `<meta property="og:image" content="${escapeHtml(metadata.image)}">`,
    '<meta name="twitter:card" content="summary_large_image">', `<meta name="twitter:title" content="${escapeHtml(metadata.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(metadata.description)}">`, `<meta name="twitter:image" content="${escapeHtml(metadata.image)}">`, schema,
  ].join('');

  // The application shell is deliberately small. Rewriting this known static
  // document avoids depending on a platform-specific HTML streaming API and
  // ensures metadata is present before React starts on every public route.
  const html = await response.text();
  const bodyMarkup = staticPageBody(path, metadata);
  const rewrittenHtml = html
    .replace(/<html\b[^>]*>/i, tag => {
      const lang=sectionFor(path)?.lang;
      return lang ? `<html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}">` : tag;
    })
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(metadata.title)}</title>`)
    .replace(/<meta\s+name=["']description["'][^>]*>/i, () => `<meta name="description" content="${escapeHtml(metadata.description)}" />`)
    .replace(/<link\s+rel=["']canonical["'][^>]*>/i, () => `<link rel="canonical" href="${canonical}" />`)
    .replace(/<meta\s+property=["']og:url["'][^>]*>/i, '')
    .replace(/<\/head>/i, () => `${headMarkup}</head>`)
    .replace(/(<div id="root">)(<\/div>)/i, (_, opening, closing) => `${opening}${bodyMarkup}${closing}`);

  // The application shell is personalised at the edge per URL. Do not allow a
  // zone-level cache rule to reuse an old `/` shell for `/products` or another
  // route after a deployment. Versioned JS, CSS, and media assets keep their
  // normal long-lived cache behaviour.
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store, max-age=0');
  headers.delete('Content-Length');
  headers.delete('ETag');
  return withCrawlerHeaders(path, new Response(rewrittenHtml, {
    headers,
    status: response.status,
    statusText: response.statusText,
  }));
};

const applyServiceWorkerRecovery = (request, response) => {
  const alreadyRecovered = request.headers.get('cookie')?.includes(SERVICE_WORKER_RECOVERY_COOKIE);
  if (!isHtmlNavigation(request) || alreadyRecovered) return response;
  const headers = new Headers(response.headers);
  headers.set('Clear-Site-Data', '"storage"');
  headers.append('Set-Cookie', `${SERVICE_WORKER_RECOVERY_COOKIE}; Max-Age=604800; Path=/; Secure; SameSite=Lax`);
  return new Response(response.body, { headers, status: response.status, statusText: response.statusText });
};

const catalogSnapshotResponse = async (request) => {
  try {
    const upstream = await fetch(PUBLIC_CATALOG_SNAPSHOT_URL, { headers: { Accept: 'application/json' } });
    const headers = new Headers(upstream.headers);
    headers.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400');
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(request.method === 'HEAD' ? null : upstream.body, { headers, status: upstream.status, statusText: upstream.statusText });
  } catch {
    return new Response(JSON.stringify({ error: 'Catalog snapshot is temporarily unavailable.' }), { headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }, status: 503 });
  }
};

// Cap the fan-out per sitemap request. Keep successful sections if another times out.
const dynamicSitemapEntries = async () => {
  const sources = [
    ['products','product','&sortBy=newest&section=products'],
    ['products','product','&sortBy=newest&section=mida'],
    ['courses','course',''], ['services','service',''],
  ];
  let incomplete=false;
  const batches=await Promise.all(sources.map(async ([key,kind,params])=>{
    const rows=[];
    for(let page=1;page<=5;page++){
      const data=await getJson(`${API_ORIGIN}/${key}?page=${page}&limit=50${params}`,3500);
      if(!Array.isArray(data?.[key])) { incomplete=true; break; }
      if(!data[key].length) break;
      for(const item of data[key]){
        if(!isSafeId(item?.id) || (item.status && item.status!=='published')) continue;
        if(kind!=='product' && !listingMetadata(kind,item)) continue;
        const date=Date.parse(item.updated_at || item.created_at || '');
        rows.push({path:'/'+kind+'/'+item.id,lastmod:Number.isFinite(date)&&date<=Date.now()?new Date(date).toISOString().slice(0,10):null});
        if(kind==='product' && isSafeId(item.seller_id) && item.seller_name?.trim())
          rows.push({path:'/profile/'+item.seller_id});
      }
      if(!(data.pagination?.hasNextPage ?? (page < Number(data.pagination?.totalPages)))) break;
    }
    return rows;
  }));
  const entries=new Map();
  for(const row of batches.flat()) if(!entries.has(row.path)) entries.set(row.path,row);
  return {rows:[...entries.values()],incomplete};
};

async function electronicsStock(){
  const data=await getJson(API_ORIGIN+'/products?section=products&category=electronics&limit=50&page=1');
  if(!Array.isArray(data?.products)) return null;
  return [...new Map(data.products.filter(eligible).map(item=>[String(item.id),item])).values()];
}

const sitemapResponse = async (request) => {
  const [dynamic,stock]=await Promise.all([dynamicSitemapEntries(),electronicsStock()]);
  const categories=stock?.length>=threshold?Object.values(electronics).map(([path])=>path):[];
  const entries = [...[...publicSeoPaths, ...marketplaceGuidePaths,rifPath,...categories].map((path) => ({ path })), ...dynamic.rows];
  const cache = dynamic.incomplete || !stock ? 'no-store' : 'public, max-age=300, s-maxage=900';
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.map((entry) => `<url><loc>${escapeHtml(`${CANONICAL_ORIGIN}${entry.path}`)}</loc>${entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : ''}</url>`).join('')}</urlset>`;
  return new Response(request.method === 'HEAD' ? null : body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' } });
};

// Serve the React shell only for browser page navigations. Returning index.html
// for every unknown URL makes a missing JavaScript asset look like a valid 200
// HTML response, which causes a blank screen after deployments.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'rifkando.com') {
      url.protocol = 'https:';
      url.hostname = 'www.rifkando.com';
      return Response.redirect(url.toString(), 301);
    }
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname === '/catalog/latest.json') return catalogSnapshotResponse(request);
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname === '/sitemap.xml') return sitemapResponse(request);

    const path = normalisePath(url.pathname);
    if (sectionFor(path) && path!==url.pathname && ['GET','HEAD'].includes(request.method))
      return Response.redirect(CANONICAL_ORIGIN+path+url.search,301);
    const category=categoryLanguage(path);
    if (marketplaceGuidePaths.includes(path) || category || path===rifPath) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      if (url.pathname !== path) return Response.redirect(`${CANONICAL_ORIGIN}${path}${url.search}`, 301);
      let content;
      if(category){
        const stock=await electronicsStock();
        if(!stock) return new Response(null,{status:503,headers:{'Retry-After':'300','Cache-Control':'no-store'}});
        if(stock.length<threshold) return Response.redirect(CANONICAL_ORIGIN+localPath('/products',category),302);
        content=categoryPage(category,stock);
      } else content=path===rifPath?rifPage():getMarketplaceGuideHtml(path);
      return new Response(request.method === 'HEAD' ? null : content, { headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'Content-Security-Policy': "default-src 'none'; style-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'",
        'X-Content-Type-Options': 'nosniff',
      } });
    }

    const assetResponse = await env.ASSETS.fetch(request);
    // Cloudflare Assets may return a redirect for an unknown browser route.
    // That redirect is correct for a missing file, but incorrect for a React
    // application route such as `/products`: serve the application shell so
    // React and the edge SEO layer can render the requested route.
    if (isPageRequest(request, normalisePath(url.pathname)) && !assetResponse.ok) {
      url.pathname = '/';
      url.search = '';
      const appShell = await env.ASSETS.fetch(new Request(url, request));
      return applyServiceWorkerRecovery(request, await applySeo(request, appShell, normalisePath(new URL(request.url).pathname)));
    }
    if (assetResponse.status !== 404) return applyServiceWorkerRecovery(request, await applySeo(request, assetResponse, normalisePath(url.pathname)));
    if (isHtmlNavigation(request)) {
      url.pathname = '/';
      url.search = '';
      const appShell = await env.ASSETS.fetch(new Request(url, request));
      return applyServiceWorkerRecovery(request, await applySeo(request, appShell, normalisePath(new URL(request.url).pathname)));
    }
    return assetResponse;
  },
};
