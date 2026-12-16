'use strict';
const assert = require('node:assert/strict');
const { monitorHeaders, expectMonitorHttp200, summarizeFailures } = require('./monitorHttp.cjs');

const catalogs = [
  ['Products', '/api/products?limit=1', 'products'],
  ['FINDit', '/api/findit/requests?limit=1', 'requests'],
  ['Courses', '/api/courses?limit=1', 'courses'],
  ['Services', '/api/services?limit=1', 'services'],
];

async function checkPublicCatalogs({ apiOrigin, browserOrigin, request = fetch }) {
  const failures = await Promise.all(catalogs.map(async ([name, path, key]) => {
    try {
      const url = apiOrigin + path;
      const response = await request(url, {
        headers: monitorHeaders({ Accept: 'application/json', Origin: browserOrigin }),
        signal: AbortSignal.timeout(12_000),
        redirect: 'error',
      });
      expectMonitorHttp200('', response);
      assert.equal(response.headers.get('access-control-allow-origin') === browserOrigin, true, 'Unexpected CORS origin');
      assert.match(response.headers.get('content-type') || '', /^application\/json\b/i, 'Expected JSON');
      const body = await response.json().catch(() => { throw new Error('Invalid JSON'); });
      const items = body?.[key];
      assert.ok(body?.success === true && Array.isArray(items) && items.length <= 1 &&
        items.every(item => item && ['number', 'string'].includes(typeof item.id) &&
          Number.isSafeInteger(Number(item.id)) && Number(item.id) > 0 &&
          typeof item.title === 'string' && item.title.trim()), 'Invalid ' + key + ' response');
      return null;
    } catch (error) {
      const failure = new Error(name + ': ' + (error.name === 'TypeError' ? 'Network request failed' : error.message.trim()));
      failure.code = error.code;
      return failure;
    }
  }));
  const failure = summarizeFailures(failures.filter(Boolean));
  if (failure) throw failure;
  return catalogs.map(([name]) => name);
}

module.exports = { checkPublicCatalogs };
