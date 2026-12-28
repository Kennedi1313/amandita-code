INSERT INTO category (store_id, name, path, weight_kg, width_cm, height_cm, length_cm)
SELECT s.id, 'Produtos', '/products/produtos', 0.500, 15, 10, 20
FROM store s
WHERE NOT EXISTS (SELECT 1 FROM category c WHERE c.store_id = s.id);
