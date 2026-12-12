const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { OAuth2Client } = require('google-auth-library');

const folder = mkdtempSync(path.join(os.tmpdir(), 'rifkando-onboarding-'));
Object.assign(process.env, {
  NODE_ENV: 'test', APP_ENV: 'test', DATABASE_ENGINE: 'sqlite', DATABASE_PATH: path.join(folder, 'test.db'),
  UPLOADS_DIR: path.join(folder, 'uploads'), OBJECT_STORAGE_DRIVER: 'local',
  JWT_SECRET: 'onboarding-test-only-jwt-key-no-production-use',
  SESSION_SECRET: 'onboarding-test-only-session-key-no-production-use',
  GOOGLE_CLIENT_ID: 'rifkando-onboarding-fixture.apps.googleusercontent.com',
  CLIENT_URL: 'https://www.rifkando.test',
});
if (process.env.ONBOARDING_TEST_DATABASE_URL) {
  const url = new URL(process.env.ONBOARDING_TEST_DATABASE_URL);
  assert.equal(url.protocol, 'postgresql:');
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.pathname, '/onboarding_guide_test');
  assert.equal(url.search, '');
  Object.assign(process.env, { DATABASE_ENGINE: 'postgres', DATABASE_URL: url.href, POSTGRES_SSL: 'false' });
}

const identities = new Map([
  ['new-test-account', { email: 'new@onboarding.test', name: 'Sara Test', email_verified: true, sub: 'new-test-subject' }],
  ['older-test-account', { email: 'existing@onboarding.test', name: 'Existing Test', email_verified: true, sub: 'existing-test-subject' }],
]);
const originalVerifier = OAuth2Client.prototype.verifyIdToken;
OAuth2Client.prototype.verifyIdToken = async ({ idToken }) => {
  assert.ok(identities.has(idToken), 'Test must not send credentials to Google');
  return { getPayload: () => identities.get(idToken) };
};

const db = require('../src/config/database');
const app = require('../src/app');
const { get, run } = require('../src/services/bookingProtocolService');
const closeDb = () => new Promise((resolve, reject) => db.close(error => error ? reject(error) : resolve()));
const listen = () => new Promise(resolve => { const server = app.listen(0, '127.0.0.1', () => resolve(server)); });

async function main() {
  await db.ready;
  assert.equal(Number((await get(db, 'SELECT COUNT(*) AS count FROM users')).count), 0);
  await run(db, 'INSERT INTO users (name, email, password) VALUES (?, ?, ?)', ['Existing Test', 'existing@onboarding.test', 'unused']);
  const server = await listen();
  const request = async (url, session, data, csrf = true) => {
    const headers = { Origin: process.env.CLIENT_URL };
    if (session) {
      headers.Cookie = session.cookie;
      if (csrf) headers['X-CSRF-Token'] = session.csrf;
    }
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`http://127.0.0.1:${server.address().port}${url}`, {
      method: data === undefined ? 'GET' : 'POST', headers, body: data === undefined ? undefined : JSON.stringify(data),
    });
    return { response, data: await response.json() };
  };
  const signIn = async (credential, status) => {
    const { response, data } = await request('/api/auth/google', null, { credential });
    assert.equal(response.status, status, JSON.stringify(data));
    assert.equal(data.user.onboarding_progress, undefined, 'Guide state is served through its private endpoint');
    return { csrf: data.csrfToken, cookie: response.headers.getSetCookie().map(v => v.split(';')[0]).join('; ') };
  };
  const guide = (session, data, csrf) => request('/api/onboarding', session, data, csrf);
  const assertStep = async (session, expected, action) => {
    const result = await guide(session, action);
    assert.equal(result.response.status, 200, JSON.stringify(result.data));
    assert.equal(result.response.headers.get('cache-control'), 'private, no-store');
    assert.equal(result.data.progress?.step || null, expected);
    return result;
  };
  try {
    assert.equal((await guide(null)).response.status, 401);
    const legacy = await signIn('older-test-account', 200);
    const newUser = await signIn('new-test-account', 201);
    await assertStep(legacy, null);
    await assertStep(newUser, 'welcome');
    assert.equal((await guide(newUser, { action: 'skip' }, false)).response.status, 403);
    assert.equal((await guide(newUser, { action: 'choose', choice: 'constructor' })).response.status, 422);
    await assertStep(newUser, 'skipped', { action: 'skip' });
    await assertStep(await signIn('new-test-account', 200), 'skipped');
    await assertStep(newUser, 'welcome', { action: 'restart' });
    const parallel = await Promise.all([guide(newUser, { action: 'choose', choice: 'explore' }), guide(newUser, { action: 'choose', choice: 'sell' })]);
    assert.deepEqual(parallel.map(x => x.response.status).sort(), [200, 409]);
    await assertStep(newUser, 'welcome', { action: 'restart' });
    await assertStep(newUser, 'explore_search', { action: 'choose', choice: 'explore' });
    await assertStep(newUser, 'explore_listing', { action: 'advance', step: 'explore_search' });
    await assertStep(newUser, 'explore_done', { action: 'viewed_listing' });
    const tip = await assertStep(newUser, 'explore_done', { action: 'tip', tip: 'food' });
    assert.deepEqual(tip.data.progress.tips, ['food']);
    await assertStep(legacy, null);
    await assertStep(legacy, 'welcome', { action: 'restart' });
    await assertStep(legacy, 'sell_setup', { action: 'choose', choice: 'sell' });
    await assertStep(legacy, 'sell_create', { action: 'advance', step: 'sell_setup' });
    await assertStep(legacy, 'sell_preview', { action: 'advance', step: 'sell_create' });
    await assertStep(legacy, 'sell_manage', { action: 'created' });
    await assertStep(legacy, 'sell_done', { action: 'advance', step: 'sell_manage' });
    await assertStep(newUser, 'welcome', { action: 'restart' });
    await assertStep(newUser, 'find_describe', { action: 'choose', choice: 'find' });
    await assertStep(newUser, 'find_offers', { action: 'advance', step: 'find_describe' });
    await assertStep(newUser, 'find_done', { action: 'advance', step: 'find_offers' });
    assert.equal(Number((await get(db, 'SELECT COUNT(*) AS count FROM findit_requests')).count), 0);
    console.log('Account onboarding HTTP tests passed (%s).', process.env.DATABASE_ENGINE);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  OAuth2Client.prototype.verifyIdToken = originalVerifier;
  await closeDb();
  rmSync(folder, { recursive: true, force: true });
});
