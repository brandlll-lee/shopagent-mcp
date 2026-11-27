PRAGMA defer_foreign_keys = ON;
CREATE TABLE purchase_carts (
 id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
 state TEXT NOT NULL DEFAULT 'OPEN' CHECK(state IN ('OPEN','LOCKED','CLOSED')),
 checkout_id TEXT, last_mutation TEXT
);
INSERT INTO purchase_carts(id,session_id,version,last_mutation)
SELECT session_id,session_id,MAX(1,version),last_mutation FROM carts;
INSERT INTO purchase_carts(id,session_id,version,state,checkout_id)
SELECT c.id,c.session_id,MAX(1,c.cart_version),
 CASE WHEN p.state IN ('PAID','EXPIRED') THEN 'CLOSED' WHEN p.id IS NOT NULL THEN 'LOCKED' ELSE 'OPEN' END,
 c.id FROM checkouts c LEFT JOIN payment_orders p ON p.checkout_id=c.id;
CREATE TABLE purchase_items (
 cart_id TEXT NOT NULL REFERENCES purchase_carts(id), variant_id TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity > 0 AND quantity <= 1000000000), PRIMARY KEY(cart_id,variant_id)
);
INSERT INTO purchase_items SELECT session_id,variant_id,quantity FROM cart_items;
INSERT INTO purchase_items SELECT c.id,json_extract(i.value,'$.variant_id'),json_extract(i.value,'$.quantity') FROM checkouts c,json_each(c.snapshot,'$.cart.items') i;
DROP TABLE cart_items;
DROP TABLE carts;
ALTER TABLE purchase_carts RENAME TO carts;
ALTER TABLE purchase_items RENAME TO cart_items;
CREATE INDEX carts_owner ON carts(session_id,id);
ALTER TABLE checkouts ADD COLUMN cart_id TEXT REFERENCES carts(id);
ALTER TABLE checkouts ADD COLUMN status TEXT NOT NULL DEFAULT 'EXPIRED' CHECK(status IN ('ACTIVE','SUPERSEDED','EXPIRED','PAYMENT_FROZEN'));
ALTER TABLE checkouts ADD COLUMN details_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE checkouts ADD COLUMN expires_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE checkouts ADD COLUMN schema_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE checkouts ADD COLUMN origin_trace_id TEXT;
ALTER TABLE checkouts ADD COLUMN origin_span_id TEXT;
UPDATE checkouts SET cart_id=id,status=CASE WHEN EXISTS(SELECT 1 FROM payment_orders p WHERE p.checkout_id=checkouts.id) THEN 'PAYMENT_FROZEN' ELSE 'EXPIRED' END,details_version=1;
CREATE UNIQUE INDEX checkout_active_cart ON checkouts(cart_id) WHERE status IN ('ACTIVE','PAYMENT_FROZEN');
ALTER TABLE payment_orders ADD COLUMN cart_id TEXT REFERENCES carts(id);
ALTER TABLE payment_orders ADD COLUMN details_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE payment_orders ADD COLUMN schema_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE payment_orders ADD COLUMN origin_trace_id TEXT;
ALTER TABLE payment_orders ADD COLUMN origin_span_id TEXT;
UPDATE payment_orders SET cart_id=checkout_id;
