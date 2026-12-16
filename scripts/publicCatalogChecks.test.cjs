'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { probe, sample, sampleStatus } = require('./uptimeMonitor.cjs');
const { EDGE_BLOCKED, monitorHeaders, verifyRelease, expectMonitorHttp200 } = require('../rifKANDI-backend/scripts/monitorHttp.cjs');
const { verifyCloudflare, verifyRailway } = require('../rifKANDI-backend/scripts/providerReleaseCheck.cjs');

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
    assert.equal(options.headers.get('origin'), origin);
    assert.equal(options.redirect, 'error');
    return reply(key);
  });
  assert.deepEqual(visited.sort(), ['courses', 'products', 'requests', 'services']);
});

test('public probes identify themselves without sending a bypass credential', () => {
  const headers = monitorHeaders({ Origin: origin });
  assert.equal(headers.get('origin'), origin);
  assert.match(headers.get('user-agent'), /rifKANDO-Monitor/);
  assert.equal(headers.has('x-rifkando-monitor-token'), false);
});

test('release verification rejects healthy-but-stale or unidentified deployments', () => {
  const expected = 'a'.repeat(40);
  assert.doesNotThrow(() => verifyRelease('API', expected, expected));
  assert.throws(() => verifyRelease('Storefront', 'b'.repeat(40), expected), /not serving the expected commit/);
  assert.throws(() => verifyRelease('API', null, expected), /release marker is missing/);
  assert.doesNotThrow(() => verifyRelease('API', null, ''));
});

test('Cloudflare verifies every active version rather than a recent successful build', async () => {
  const expected = 'a'.repeat(40);
  const first = '11111111-1111-4111-8111-111111111111';
  const second = '22222222-2222-4222-8222-222222222222';
  const args = { account: 'b'.repeat(32), worker: 'rifkando', token: 'fixture', expected };
  const request = stale => async (url, options) => {
    assert.equal(new URL(url).origin, 'https://api.cloudflare.com');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer fixture');
    const result = url.endsWith('/deployments') ? { deployments: [{ versions: [
      { version_id: first, percentage: 90 }, { version_id: second, percentage: 10 },
    ] }] } : { builds: {
      [first]: { build_trigger_metadata: { commit_hash: expected } },
      [second]: { build_trigger_metadata: { commit_hash: stale ? 'c'.repeat(40) : expected } },
    } };
    return Response.json({ success: true, result });
  };
  await verifyCloudflare({ ...args, request: request(false) });
  await assert.rejects(verifyCloudflare({ ...args, request: request(true) }), /expected commit/);
});

test('Railway release verification checks identity, commit and database readiness', async () => {
  const expected = 'a'.repeat(40);
  const args = { origin: 'https://fixture.up.railway.app', expected };
  const request = ready => async url => new URL(url).pathname === '/health'
    ? Response.json({ status: 'ok', service: 'rifkando-api' }, { headers: { 'x-rifkando-release': expected } })
    : Response.json({ status: ready ? 'ready' : 'not_ready' });
  await verifyRailway({ ...args, request: request(true) });
  await assert.rejects(verifyRailway({ ...args, request: request(false) }), /database readiness/);
  await assert.rejects(verifyRailway({ ...args, origin: 'https://fixture.up.railway.app.evil.test', request: request(true) }), /approved Railway/);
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
    code: EDGE_BLOCKED,
    message: 'Storefront HTTP 403 (Cloudflare challenge, Cloudflare edge, CF-Ray aabb1122-LIS)',
  });
});

test('only confirmed Cloudflare challenges are inconclusive; mixed failures remain failures', async () => {
  const challenged = () => new Response('', { status: 403, headers: { 'cf-mitigated': 'challenge' } });
  const run = mixed => () => probe('catalog', async url =>
    mixed && keyFor(url) === 'services' ? new Response('', { status: 503 }) : challenged());
  assert.equal((await sampleStatus(run(false), async () => {})).blocked, true);
  assert.equal((await sampleStatus(run(true), async () => {})).blocked, false);
  await assert.rejects(probe('storefront', async () => new Response('', { headers: { 'cf-mitigated': 'challenge' } })), { code: EDGE_BLOCKED });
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
