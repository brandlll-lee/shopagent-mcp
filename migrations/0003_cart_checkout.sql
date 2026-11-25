CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  token_digest TEXT NOT NULL UNIQUE
);
CREATE TABLE carts (
  session_id TEXT PRIMARY KEY REFERENCES sessions(id),
  version INTEGER NOT NULL DEFAULT 0 CHECK(version >= 0),
  last_mutation TEXT
);
CREATE TABLE cart_items (
  session_id TEXT NOT NULL REFERENCES carts(session_id),
  variant_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity > 0 AND quantity <= 1000000000),
  PRIMARY KEY(session_id, variant_id)
);
CREATE TABLE checkouts (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  cart_version INTEGER NOT NULL,
  snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
  snapshot_digest TEXT NOT NULL,
  facts TEXT NOT NULL,
  key_digest TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  UNIQUE(session_id, key_digest)
);
