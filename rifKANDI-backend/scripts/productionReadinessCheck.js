const assert = require('node:assert/strict');
const { checkPublicCatalogs } = require('./publicCatalogChecks.cjs');
const { EDGE_BLOCKED, summarizeFailures, monitorHeaders, verifyRelease, expectMonitorHttp200 } = require('./monitorHttp.cjs');

const apiOrigin = String(process.env.API_BASE_URL || 'https://api.rifkando.com').replace(/\/$/, '');
const storefrontOrigin = String(process.env.STOREFRONT_URL || 'https://www.rifkando.com').replace(/\/$/, '');
const browserOrigin = String(process.env.STOREFRONT_ORIGIN || storefrontOrigin).replace(/\/$/, '');

const fetchWithTimeout = async (url, options = {}) => {
  const signal = AbortSignal.timeout(20_000);
  return fetch(url, {
    ...options, headers: monitorHeaders(options.headers),
    signal, redirect: 'error',
  });
};

const expectOk = async (label, url, options) => {
  const response = await fetchWithTimeout(url, options);
  expectMonitorHttp200(label, response);
  return response;
};

const checkStorefront = async () => {
  const storefront = await expectOk('Storefront', `${storefrontOrigin}/`, { headers: { Accept: 'text/html' } });
  assert.match(storefront.headers.get('content-type') || '', /text\/html/i, 'Storefront must return HTML.');
  const html = await storefront.text();
  assert.match(html, /<[^>]+\bid=["']root["']/i, 'Storefront app shell is missing.');
  verifyRelease('Storefront', html.match(/<meta\s+name=["']rifkando-release["']\s+content=["']([0-9a-f]{40})["']/i)?.[1]);
  return ['storefront'];
};

const checkApi = async () => {
  const corsHeaders = { Origin: browserOrigin, Accept: 'application/json' };
  const health = await expectOk('API liveness', `${apiOrigin}/health`, { headers: corsHeaders });
  assert.equal((await health.json()).status, 'ok', 'API liveness payload is invalid.');
  assert.equal(health.headers.get('access-control-allow-origin'), browserOrigin, 'API CORS does not allow the storefront.');
  verifyRelease('API', health.headers.get('x-rifkando-release'));

  const database = await expectOk('Database readiness', `${apiOrigin}/ready`, { headers: corsHeaders });
  assert.equal((await database.json()).status, 'ready', 'Database readiness payload is invalid.');

  const storage = await expectOk('Storage readiness', `${apiOrigin}/ready/storage`, { headers: corsHeaders });
  const storageBody = await storage.json();
  assert.equal(storageBody.status, 'ready', 'Storage readiness payload is invalid.');
  assert.equal(storageBody.resource, 'storage', 'Storage readiness resource is invalid.');
  const catalogs = await checkPublicCatalogs({ apiOrigin, browserOrigin });
  return ['api', 'database', 'storage', 'cors', ...catalogs];
};

const run = async () => {
  const scope = process.env.READINESS_SCOPE || 'all';
  assert.ok(['all', 'storefront', 'api'].includes(scope), 'Unknown readiness scope.');
  const groups = scope === 'all' ? [checkStorefront, checkApi] : [scope === 'storefront' ? checkStorefront : checkApi];
  const results = await Promise.allSettled(groups.map(check => check()));
  const failure = summarizeFailures(results.filter(result => result.status === 'rejected').map(result => result.reason));
  const checks = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
  console.log(JSON.stringify({
    status: !failure ? 'ready' : failure.code === EDGE_BLOCKED ? 'edge_blocked' : 'not_ready',
    storefront: storefrontOrigin,
    api: apiOrigin,
    checks,
  }));
  if (failure) throw failure;
};

run().catch((error) => {
  const blocked = error.code === EDGE_BLOCKED;
  console.error((blocked ? 'Public verification blocked by Cloudflare: ' : 'Production readiness check failed: ') + error.message);
  process.exitCode = blocked ? 2 : 1;
});
