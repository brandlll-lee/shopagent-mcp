ALTER TABLE products ADD COLUMN enrichment TEXT;

UPDATE variants SET quantity = CASE WHEN json_extract(quantity, '$.basis') = 'piece' THEN NULL ELSE json_object(
  'size', json_object('value', json_extract(quantity, '$.per_unit'), 'unit', json_extract(quantity, '$.basis')),
  'pack_quantity', json_extract(quantity, '$.pack_count'),
  'total_quantity', json_extract(quantity, '$.total')
) END,
unit_price_key = CASE WHEN json_extract(quantity, '$.basis') = 'piece' THEN NULL ELSE unit_price_key END
WHERE quantity IS NOT NULL AND json_extract(quantity, '$.per_unit') IS NOT NULL;
