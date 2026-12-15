const assert = require('node:assert/strict');
const { test } = require('node:test');
const { reportWindow, readCohort, cohortSql } = require('./productCodFunnel');
const { isProductCheckoutSignalPath, makeProductCheckoutSignalHandler } = require('../src/services/productCheckoutSignal');

test('cohort defaults to 28 UTC days with three days of follow-up', () => {
  const now = new Date('2026-12-15T15:00:00Z');
  assert.deepEqual(reportWindow(undefined, undefined, now), ['2026-11-14T00:00:00.000Z', '2026-12-12T00:00:00.000Z']);
  assert.throws(() => reportWindow('2026-02-30', '2026-03-01', now));
  assert.throws(() => reportWindow('2026-01-01', '2026-12-15', now));
  assert.throws(() => reportWindow('2026-12-15', '2026-12-15', now));
});

test('report uses one read-only bounded transaction and preserves zero-order N/A', async () => {
  const calls = [];
  const client = { query: async (...args) => {
    calls.push(args);
    if (args[0] === cohortSql) return { rows: [{ placed: 0, delivered: 0 }] };
  } };
  const dates = ['2026-11-14T00:00:00.000Z', '2026-12-12T00:00:00.000Z'];
  assert.equal((await readCohort(client, dates)).delivered_rate_percent, null);
  assert.deepEqual(calls, [['BEGIN READ ONLY'], ["SET LOCAL statement_timeout = '8s'"], [cohortSql, dates], ['ROLLBACK']]);
  assert.match(cohortSql, /BOOL_AND\(f.status = 'delivered'/);
  assert.doesNotMatch(cohortSql, /shipping_address|email|phone|customer_delivery_fee|payment_details/i);
});

test('rolls back if the report query fails', async () => {
  const queries = [];
  await assert.rejects(() => readCohort({ query: async (sql) => {
    queries.push(sql);
    if (sql === cohortSql) throw new Error('timeout');
  } }, []), /timeout/);
  assert.equal(queries.at(-1), 'ROLLBACK');
});

test('telemetry emits only allowlisted stages, rejects extra fields and bounds volume', () => {
  const output = [];
  let now = 0;
  const handler = makeProductCheckoutSignalHandler({ emit: (...args) => output.push(args), now: () => now });
  const record = (body) => {
    const response = { status(code) { return { end: () => code }; } };
    return handler({ body, user: { id: 9 }, requestId: 'not-for-analytics' }, response);
  };
  assert.equal(record({ stage: 'opened', email: 'not-for-analytics' }), 422);
  assert.equal(record({ stage: 'unexpected' }), 422);
  assert.equal(record(['opened']), 422);
  assert.equal(record({ stage: 'opened' }), 204);
  assert.deepEqual(output, [['info', 'product_cod_checkout_stage', { stage: 'opened' }]]);
  for (let i = 1; i < 300; i += 1) assert.equal(record({ stage: 'review_reached' }), 204);
  assert.equal(record({ stage: 'submit_attempted' }), 429);
  now = 60000;
  assert.equal(record({ stage: 'submit_attempted' }), 204);
  assert.equal(isProductCheckoutSignalPath('/API/Telemetry/Product-Checkout/'), true);
  assert.equal(isProductCheckoutSignalPath('/api/orders'), false);
});
