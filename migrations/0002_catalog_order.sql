ALTER TABLE variants ADD COLUMN unit_price_key TEXT;
CREATE INDEX variants_price ON variants(price, id);
CREATE INDEX variants_unit_order ON variants(json_extract(quantity, '$.basis'), unit_price_key, id);
CREATE INDEX products_category ON products(category, id);
CREATE INDEX variants_order_preparation ON variants(id) WHERE quantity IS NOT NULL AND unit_price_key IS NULL;
