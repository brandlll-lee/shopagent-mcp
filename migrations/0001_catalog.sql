CREATE TABLE catalog_metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  brands TEXT NOT NULL,
  category TEXT NOT NULL,
  purpose TEXT NOT NULL,
  ingredients TEXT,
  description TEXT,
  source TEXT NOT NULL,
  source_code TEXT NOT NULL UNIQUE,
  source_url TEXT NOT NULL,
  source_modified_at INTEGER NOT NULL,
  source_quantity TEXT NOT NULL
);

CREATE TABLE variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  sku TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  price INTEGER NOT NULL CHECK(price >= 0 AND price <= 1000000000),
  stock INTEGER NOT NULL CHECK(stock >= 0),
  quantity TEXT,
  delivery_min_days INTEGER,
  delivery_max_days INTEGER,
  CHECK ((delivery_min_days IS NULL AND delivery_max_days IS NULL) OR (delivery_min_days >= 1 AND delivery_max_days >= delivery_min_days AND delivery_max_days <= 30))
);

CREATE INDEX variants_product ON variants(product_id);
CREATE VIRTUAL TABLE product_search USING fts5(product_id UNINDEXED, name, brands, category, purpose, ingredients, description, tokenize='unicode61 remove_diacritics 2');
