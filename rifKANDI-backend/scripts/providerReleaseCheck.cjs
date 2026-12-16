'use strict';
const assert = require('node:assert/strict');
const { verifyRelease, expectMonitorHttp200 } = require('./monitorHttp.cjs');

async function verifyCloudflare({ account, worker, token, expected, request = fetch }) {
  assert.match(account || '', /^[a-f0-9]{32}$/i, 'Cloudflare account ID is missing or invalid.');
  assert.match(worker || '', /^[a-z0-9-]+$/, 'Cloudflare Worker name is missing or invalid.');
  assert.ok(token, 'Cloudflare release metadata requires a scoped read token.');
  assert.match(expected || '', /^[a-f0-9]{40}$/i, 'An expected full commit is required.');
  const root = 'https://api.cloudflare.com/client/v4/accounts/' + account;
  const get = async path => {
    const response = await request(root + path, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      redirect: 'error', signal: AbortSignal.timeout(12_000),
    });
    expectMonitorHttp200('Cloudflare metadata API', response);
    const data = await response.json();
    assert.equal(data.success, true, 'Cloudflare metadata API refused the request.');
    return data.result;
  };
  const versions = (await get('/workers/scripts/' + worker + '/deployments'))?.deployments?.[0]?.versions
    ?.filter(version => version.percentage > 0);
  assert.ok(versions?.length && versions.length <= 20 &&
    versions.every(version => /^[a-f0-9-]{36}$/i.test(version.version_id) && Number.isFinite(version.percentage)) &&
    Math.abs(versions.reduce((sum, version) => sum + version.percentage, 0) - 100) < 0.001,
  'Cloudflare did not report a complete active traffic allocation.');
  const ids = versions.map(version => version.version_id);
  const builds = (await get('/builds/builds?version_ids=' + encodeURIComponent(ids.join(','))))?.builds;
  for (const id of ids) verifyRelease('Cloudflare live version', builds?.[id]?.build_trigger_metadata?.commit_hash, expected);
}

async function verifyRailway({ origin, expected, request = fetch }) {
  assert.match(origin || '', /^https:\/\/[a-z0-9-]+\.up\.railway\.app\/?$/, 'An existing, approved Railway service URL is required.');
  const get = async path => {
    const response = await request(new URL(path, origin).href, {
      headers: { Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(12_000),
    });
    expectMonitorHttp200('Railway ' + path, response);
    return response;
  };
  const health = await get('/health');
  const body = await health.json();
  assert.equal(body.service, 'rifkando-api', 'Unexpected Railway service identity.');
  assert.equal(body.status, 'ok', 'Railway API liveness is invalid.');
  verifyRelease('Railway API', health.headers.get('x-rifkando-release'), expected);
  assert.equal((await (await get('/ready')).json()).status, 'ready', 'Railway database readiness is invalid.');
}

async function main(env = process.env) {
  const { PROVIDER_SCOPE: scope, EXPECTED_RELEASE_SHA: expected } = env;
  if (scope === 'cloudflare') {
    await verifyCloudflare({ account: env.CF_ACCOUNT_ID, worker: env.CF_WORKER_NAME, token: env.CF_RELEASE_READ_TOKEN, expected });
  } else if (scope === 'railway') {
    await verifyRailway({ origin: env.RAILWAY_RELEASE_ORIGIN, expected });
  } else throw new Error('Unknown provider verification scope.');
  console.log(scope + ' release check passed. This does not verify public customer reachability.');
}

module.exports = { verifyCloudflare, verifyRailway };
if (require.main === module) main().catch(error => {
  console.error('Provider release check failed: ' + error.message);
  process.exitCode = 1;
});
