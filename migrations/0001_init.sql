-- AdMitra D1 schema. Apply with:
--   npx wrangler d1 migrations apply admitra --remote

-- One row per paying customer. Only the SHA-256 of the access code is stored.
CREATE TABLE customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  plan TEXT NOT NULL CHECK (plan IN ('starter', 'business', 'premium')),
  code_hash TEXT NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Counters: one row per customer per month (period 'YYYY-MM', India time),
-- plus a site-wide row per day (customer_id '_all', period 'YYYY-MM-DD').
CREATE TABLE usage (
  customer_id TEXT NOT NULL,
  period TEXT NOT NULL,
  generations INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (customer_id, period)
);

-- One row per finished ad pack, for cost tracking. No brief text is kept.
CREATE TABLE generations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  model TEXT,
  input_tokens INTEGER,
  output_tokens INTEGER
);
CREATE INDEX generations_by_customer ON generations (customer_id, created_at);
