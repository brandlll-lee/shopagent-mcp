CREATE TABLE buyer_reviews (
  checkout_id TEXT PRIMARY KEY REFERENCES checkouts(id),
  token_digest TEXT NOT NULL,
  snapshot_digest TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  confirmed_at INTEGER
);
CREATE TABLE payment_orders (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  checkout_id TEXT NOT NULL UNIQUE REFERENCES checkouts(id),
  key_digest TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
  snapshot_digest TEXT NOT NULL,
  total INTEGER NOT NULL CHECK(total >= 50 AND total <= 99999999),
  app_url TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('PREPARING_PAYMENT','PAYMENT_UNCERTAIN','PENDING_PAYMENT','PAID','EXPIRED')),
  stripe_session_id TEXT UNIQUE,
  payment_url TEXT,
  expires_at INTEGER,
  paid_at INTEGER,
  UNIQUE(session_id,key_digest)
);
CREATE TABLE payment_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES payment_orders(id),
  type TEXT NOT NULL,
  stripe_session_id TEXT NOT NULL,
  received_at INTEGER NOT NULL
);
