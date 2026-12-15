const { createPostgresPool } = require('../src/config/postgres');

// One order is one conversion, even when it has multiple seller parcels.
// Counts only: do not select customer details, monetary fields, or free text.
const cohortSql = `
  WITH report_period AS (
    SELECT $1::timestamptz AS started_at, $2::timestamptz AS ended_at,
           transaction_timestamp() AS observed_at
  ),
  eligible AS (
    SELECT o.id
    FROM public.orders o
    CROSS JOIN report_period w
    WHERE o.created_at >= w.started_at AND o.created_at < w.ended_at
      AND o.payment_method = 'cash'
      AND EXISTS (SELECT 1 FROM public.order_items i WHERE i.order_id = o.id)
      AND NOT EXISTS (
        SELECT 1 FROM public.order_items i
        LEFT JOIN public.products p ON p.id = i.product_id
        WHERE i.order_id = o.id AND (p.id IS NULL OR COALESCE(p.marketplace_section, 'products') <> 'products')
      )
      AND NOT EXISTS (SELECT 1 FROM public.findit_orders fo WHERE fo.order_id = o.id)
      AND NOT EXISTS (SELECT 1 FROM public.cod_fulfillments f WHERE f.order_id = o.id AND f.source <> 'product')
  ),
  stages AS (
    SELECT e.id,
      COUNT(f.id) > 0 AS tracked,
      COALESCE(BOOL_AND(f.confirmed_at IS NOT NULL), FALSE) AS confirmed,
      COALESCE(BOOL_AND(f.delivery_partner_contacted_at IS NOT NULL), FALSE) AS handoff_requested,
      COALESCE(BOOL_AND(f.delivery_fee_quoted_at IS NOT NULL AND f.delivery_deadline_at IS NOT NULL), FALSE) AS delivery_plan,
      COALESCE(BOOL_AND(f.dispatched_at IS NOT NULL), FALSE) AS dispatched,
      COALESCE(BOOL_AND(f.status = 'delivered' AND f.delivered_at IS NOT NULL), FALSE) AS delivered,
      COALESCE(BOOL_OR(f.status IN ('cancelled', 'refused', 'returned')), FALSE) AS terminal_exception,
      COALESCE(BOOL_OR(f.status = 'cancelled'), FALSE) AS cancelled,
      COALESCE(BOOL_OR(f.status = 'refused'), FALSE) AS refused,
      COALESCE(BOOL_OR(f.status = 'returned'), FALSE) AS returned,
      COALESCE(BOOL_OR(f.status = 'pending_confirmation' AND f.confirmation_expires_at <= w.observed_at), FALSE) AS overdue_confirm,
      COALESCE(BOOL_OR(f.status = 'shipped' AND f.delivery_deadline_at <= w.observed_at), FALSE) AS overdue_delivery
    FROM eligible e
    CROSS JOIN report_period w
    LEFT JOIN public.cod_fulfillments f ON f.order_id = e.id
    GROUP BY e.id
  )
  SELECT
    w.started_at, w.ended_at, w.observed_at,
    a.*
  FROM report_period w
  CROSS JOIN (
    SELECT COUNT(*)::int AS placed,
      COUNT(*) FILTER (WHERE tracked)::int AS tracked,
      COUNT(*) FILTER (WHERE confirmed)::int AS seller_confirmed,
      COUNT(*) FILTER (WHERE handoff_requested)::int AS handoff_requested,
      COUNT(*) FILTER (WHERE delivery_plan)::int AS delivery_plan_set,
      COUNT(*) FILTER (WHERE dispatched)::int AS dispatched,
      COUNT(*) FILTER (WHERE delivered)::int AS delivered,
      COUNT(*) FILTER (WHERE terminal_exception)::int AS orders_with_terminal_exception,
      COUNT(*) FILTER (WHERE cancelled)::int AS orders_with_cancelled_parcel,
      COUNT(*) FILTER (WHERE refused)::int AS orders_with_refused_parcel,
      COUNT(*) FILTER (WHERE returned)::int AS orders_with_returned_parcel,
      COUNT(*) FILTER (WHERE dispatched AND NOT delivered AND NOT terminal_exception)::int AS awaiting_delivery,
      COUNT(*) FILTER (WHERE delivery_plan AND NOT dispatched AND NOT terminal_exception)::int AS awaiting_pickup,
      COUNT(*) FILTER (WHERE handoff_requested AND NOT delivery_plan AND NOT dispatched AND NOT terminal_exception)::int AS awaiting_delivery_plan,
      COUNT(*) FILTER (WHERE confirmed AND NOT handoff_requested AND NOT dispatched AND NOT terminal_exception)::int AS awaiting_handoff_request,
      COUNT(*) FILTER (WHERE tracked AND NOT confirmed AND NOT dispatched AND NOT terminal_exception)::int AS awaiting_seller_confirmation,
      COUNT(*) FILTER (WHERE overdue_confirm)::int AS overdue_seller_confirmation,
      COUNT(*) FILTER (WHERE overdue_delivery)::int AS overdue_delivery
    FROM stages
  ) a
`;

function reportWindow(start, end, now = new Date()) {
  const today = new Date(now.toISOString().slice(0, 10));
  const parseDay = (value) => {
    const result = new Date(value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(+result) || result.toISOString().slice(0, 10) !== value) {
      throw new Error('Provide dates in YYYY-MM-DD format (UTC).');
    }
    return result;
  };
  const until = end ? parseDay(end) : new Date(+today - 3 * 86400000);
  const since = start ? parseDay(start) : new Date(+until - 28 * 86400000);
  if (+since >= +until || +until > +today || +until - +since > 90 * 86400000) {
    throw new Error('Use a past UTC date range of 1 to 90 days.');
  }
  return [since.toISOString(), until.toISOString()];
}

async function readCohort(client, dates) {
  await client.query('BEGIN READ ONLY');
  try {
    await client.query("SET LOCAL statement_timeout = '8s'");
    const { rows: [counts] } = await client.query(cohortSql, dates);
    return {
      scope: 'Products-only COD orders; each milestone requires all seller parcels',
      ...counts,
      delivered_rate_percent: counts.placed ? Math.round(1000 * counts.delivered / counts.placed) / 10 : null,
    };
  } finally {
    await client.query('ROLLBACK');
  }
}

async function run() {
  require('dotenv').config({ quiet: true });
  const args = process.argv.slice(2);
  if (args.length !== 0 && args.length !== 2) throw new Error('Usage: npm run report:product-cod -- [START END]');
  const dates = reportWindow(...args);
  // Keep report connections independent of the live app pool and always verify TLS.
  process.env.POSTGRES_POOL_MAX = '1';
  process.env.POSTGRES_SSL = 'true';
  const url = new URL(process.env.COD_REPORT_DATABASE_URL || process.env.DATABASE_URL || '');
  // Do not let URL-level SSL settings override the pool's certificate checks.
  for (const option of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'sslnegotiation', 'uselibpqcompat']) {
    url.searchParams.delete(option);
  }
  const pool = createPostgresPool(url.toString());
  try {
    const client = await pool.connect();
    try {
      console.log(JSON.stringify(await readCohort(client, dates), null, 2));
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

if (require.main === module) run().catch((error) => {
  // Connection providers can put hostnames and account identifiers in messages.
  const code = /^[A-Z0-9_]+$/.test(error.code || '') ? error.code : 'CHECK_CONFIGURATION';
  console.error(`Products COD report failed (${code}). No order data was changed.`);
  process.exitCode = 1;
});

module.exports = { reportWindow, readCohort, cohortSql };
