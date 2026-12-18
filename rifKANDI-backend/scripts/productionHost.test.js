const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { productionHost } = require('../src/middleware/productionHost');

const production = { RAILWAY_SERVICE_ID: 'fixture', RAILWAY_ENVIRONMENT_NAME: 'production' };

test('production host gate preserves the API and platform readiness only', async (t) => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(productionHost(production));
  app.use((_req, res) => res.sendStatus(204));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => server.close());
  for (const [host, path, method, expected] of [
    ['api.rifkando.com', '/api/products', 'GET', 204],
    ['API.RIFKANDO.COM:443', '/api/auth/google', 'OPTIONS', 204],
    ['api.rifkando.com', '/api/cart', 'POST', 204],
    ['healthcheck.railway.app:8080', '/ready', 'GET', 204],
    ['127.0.0.1:5000', '/ready', 'HEAD', 204],
    ['localhost', '/api/products', 'GET', 421],
    ['healthcheck.railway.app', '/ready/storage', 'GET', 421],
    ['healthcheck.railway.app', '/ready', 'POST', 421],
    ['fixture.up.railway.app', '/api/products', 'GET', 421],
    ['api.rifkando.com.example.test', '/health', 'GET', 421],
  ]) {
    const response = await new Promise((resolve, reject) => {
      require('node:http').request({
        hostname: '127.0.0.1', port: server.address().port, path, method,
        headers: { host, 'x-forwarded-host': 'api.rifkando.com' },
      }, resolve).on('error', reject).end();
    });
    response.resume();
    assert.equal(response.statusCode, expected, host + path);
    if (expected === 421) assert.equal(response.headers['cache-control'], 'no-store');
  }
});

test('local and staging routing are unchanged', () => {
  for (const env of [{}, { ...production, RAILWAY_ENVIRONMENT_NAME: 'staging' }]) {
    assert.equal(productionHost(env)({}, {}, () => 'pass'), 'pass');
  }
});
