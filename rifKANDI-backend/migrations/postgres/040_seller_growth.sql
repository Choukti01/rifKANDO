CREATE TABLE IF NOT EXISTS seller_growth_daily (
  seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_key INTEGER NOT NULL,
  kind TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  visits INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (seller_id, day_key, kind, target_id)
);
