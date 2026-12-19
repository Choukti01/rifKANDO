const targets = {
  product: "SELECT seller_id FROM products WHERE id = ? AND status = 'published'",
  course: "SELECT instructor_id AS seller_id FROM courses WHERE id = ? AND COALESCE(status,'published') = 'published'",
  service: "SELECT provider_id AS seller_id FROM services WHERE id = ? AND status = 'published'",
  profile: "SELECT id AS seller_id FROM users WHERE id = ? AND marketplace_status = 'active' AND (role = 'seller' OR seller_type IS NOT NULL)"
};

const all = (db, sql, args) => new Promise((resolve, reject) =>
  db.all(sql, args, (err, rows) => err ? reject(err) : resolve(rows)));

const day = () => Math.floor(Date.now() / 86400000);

function growthRoutes({ db, protect, requireSeller, createRateLimiter }) {
  const router = require('express').Router();
  const limit = createRateLimiter({ windowMs: 60000, max: 40, message: 'Please try again later.' });

  // No viewer IDs, URLs, IP addresses or referrers in the analytics table.
  router.post('/growth/visit', protect, limit, (req, res) => {
    const { kind, id } = req.body || {};
    if (typeof kind !== 'string' || !Object.hasOwn(targets, kind) ||
        !Number.isSafeInteger(id) || id < 1) return res.sendStatus(400);
    db.run(`INSERT INTO seller_growth_daily (seller_id, day_key, kind, target_id)
      SELECT seller_id, ?, ?, ? FROM (${targets[kind]}) AS target
      WHERE seller_id <> ?
      ON CONFLICT (seller_id, day_key, kind, target_id)
      DO UPDATE SET visits = seller_growth_daily.visits + 1`,
    [day(), kind, id, id, req.user.id], err => res.sendStatus(err ? 503 : 204));
  });

  router.get('/seller/growth', protect, requireSeller, limit, async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    const owner = req.user.id;
    const since = day() - 29;
    const start = new Date(since * 86400000).toISOString().slice(0, 10);
    try {
      const [items, visits, demand] = await Promise.all([
        all(db, `WITH results AS (
          SELECT 'product' AS kind, oi.product_id AS target_id,
            COUNT(DISTINCT f.order_id) AS attempts,
            COUNT(DISTINCT CASE WHEN f.status = 'delivered' THEN f.order_id END) AS wins
          FROM cod_fulfillments f JOIN order_items oi ON oi.order_id = f.order_id
          WHERE f.seller_id = ? AND f.source = 'product' AND f.created_at >= ?
          GROUP BY oi.product_id
          UNION ALL
          SELECT 'service', service_id, COUNT(*), SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)
          FROM service_orders WHERE provider_id = ? AND created_at >= ? GROUP BY service_id
          UNION ALL
          SELECT 'course', course_id, COUNT(*), SUM(CASE WHEN payment_status = 'verified' THEN 1 ELSE 0 END)
          FROM course_bank_transfers WHERE instructor_id = ? AND created_at >= ? GROUP BY course_id
        ), listings AS (
          SELECT 'product' AS kind, id, title, description, image, stock, COALESCE(marketplace_section,'products') AS section
          FROM products WHERE seller_id = ? AND status = 'published'
          UNION ALL
          SELECT 'service', id, title, description, image, NULL, 'services'
          FROM services WHERE provider_id = ? AND status = 'published'
          UNION ALL
          SELECT 'course', id, title, description, image, NULL, 'courses'
          FROM courses WHERE instructor_id = ? AND COALESCE(status,'published') = 'published'
        )
        SELECT l.kind, l.section, l.id, l.title, l.stock,
          LENGTH(TRIM(COALESCE(l.description,''))) AS detail_length,
          LENGTH(TRIM(COALESCE(l.image,''))) AS cover_length, r.attempts, r.wins
        FROM listings l LEFT JOIN results r ON r.kind = l.kind AND r.target_id = l.id`,
        [owner,start,owner,start,owner,start,owner,owner,owner]),
        all(db, `SELECT kind, target_id, SUM(visits) AS hits FROM seller_growth_daily
          WHERE seller_id = ? AND day_key >= ? GROUP BY kind, target_id`, [owner, since]),
        all(db, `SELECT category, COUNT(*) AS requests FROM findit_requests r
          WHERE r.status = 'active' AND r.buyer_id <> ? AND NOT EXISTS (
            SELECT 1 FROM findit_offers f WHERE f.request_id = r.id AND f.seller_id = ?)
          GROUP BY category ORDER BY COUNT(*) DESC, category LIMIT 3`, [owner,owner])
      ]);
      const hits = new Map(visits.map(v => [v.kind + ':' + v.target_id, Number(v.hits)]));
      const listings = items.map(row => {
        const { kind, section, id, title } = row;
        const views = hits.get(kind + ':' + id) || 0;
        const stock = row.stock == null ? null : Number(row.stock);
        const attempts = Number(row.attempts || 0);
        const wins = Number(row.wins || 0);
        const action = stock === 0 ? 'out' : stock !== null && stock <= 3 ? 'low'
          : !Number(row.cover_length) ? 'cover' : Number(row.detail_length) < 80 ? 'details'
          : views >= 10 && !attempts ? 'review' : null;
        return { kind, section, id, title, views, stock, attempts, wins, action };
      });
      const priority = ['out','low','cover','details','review',null];
      listings.sort((a,b) => priority.indexOf(a.action) - priority.indexOf(b.action) ||
        b.views - a.views || b.id - a.id);
      return res.json({ start, profile: hits.get('profile:' + owner) || 0, listings, demand });
    } catch (err) {
      console.error('seller_growth_unavailable', err.code);
      return res.status(503).json({ error: 'Seller insights unavailable.' });
    }
  });
  return router;
}
module.exports = growthRoutes;
