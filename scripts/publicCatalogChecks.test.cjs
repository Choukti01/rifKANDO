'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { probe, sample } = require('./uptimeMonitor.cjs');
const { expectMonitorHttp200 } = require('../rifKANDI-backend/scripts/monitorHttp.cjs');

const origin = 'https://www.rifkando.com';
const reply = (key, items = []) => Response.json({ success: true, [key]: items }, {
  headers: { 'access-control-allow-origin': origin },
});
const keyFor = url => new URL(url).pathname.split('/').at(-1);

test('checks all four buyer-facing catalogs with a one-item request and accepts empty lists', async () => {
  const visited = [];
  await probe('catalog', async (url, options) => {
    const key = keyFor(url);
    visited.push(key);
    assert.equal(new URL(url).search, '?limit=1');
    assert.equal(options.headers.Origin, origin);
    return reply(key);
  });
  assert.deepEqual(visited.sort(), ['courses', 'products', 'requests', 'services']);
});

test('reports failed sections without leaking response bodies', async () => {
  await assert.rejects(probe('catalog', async url => {
    const key = keyFor(url);
    if (key === 'requests') return new Response('internal details', { status: 500 });
    if (key === 'services') return reply(key, [{ id: 9, title: '' }]);
    if (key === 'courses') return new Response('<html>', { headers: { 'content-type': 'text/html', 'access-control-allow-origin': origin } });
    return reply(key, [{ id: '1', title: 'Valid listing' }]);
  }), { message: 'FINDit: HTTP 500; Courses: Expected JSON; Services: Invalid services response' });
});

test('identifies a challenge without mistaking it for a successful probe', () => {
  const blocked = new Response('do not include this body in alerts', {
    status: 403,
    headers: { 'server': 'cloudflare', 'cf-ray': 'aabb1122-LIS', 'cf-mitigated': 'challenge' },
  });
  assert.throws(() => expectMonitorHttp200('Storefront', blocked), {
    message: 'Storefront HTTP 403 (Cloudflare challenge, Cloudflare edge, CF-Ray aabb1122-LIS)',
  });
});

test('retries a transient failure and treats two invalid HTTP 200 responses as an incident', async () => {
  let failures = 0;
  const run = () => probe('catalog', async url => {
    const key = keyFor(url);
    return reply(key, key === 'services' && failures-- > 0 ? null : []);
  });
  failures = 1;
  assert.equal(await sample(run, async () => {}), null);
  failures = 2;
  assert.equal(await sample(run, async () => {}), 'Services: Invalid services response');
  assert.equal(await sample(run, async () => {}), null);
});
