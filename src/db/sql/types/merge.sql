UPDATE clusters AS t SET
  x = (t.x * t.count + f.x * f.count) / NULLIF(t.count + f.count, 0),
  y = (t.y * t.count + f.y * f.count) / NULLIF(t.count + f.count, 0),
  count = t.count + f.count,
  updated_at = now()
FROM clusters AS f
WHERE f.type_id = ${from_id}
  AND t.type_id = ${into_id}
  AND t.geohash = f.geohash
  AND t.muni = f.muni
  AND t.zoom = f.zoom;

DELETE FROM clusters AS f
USING clusters AS t
WHERE f.type_id = ${from_id}
  AND t.type_id = ${into_id}
  AND t.geohash = f.geohash
  AND t.muni = f.muni
  AND t.zoom = f.zoom;

UPDATE clusters SET type_id = ${into_id}, updated_at = now()
WHERE type_id = ${from_id};

UPDATE locations SET
  type_ids = CASE
    WHEN type_ids @> ARRAY[${into_id}::integer]
      THEN array_remove(type_ids, ${from_id}::integer)
    ELSE array_replace(type_ids, ${from_id}::integer, ${into_id}::integer)
  END
WHERE type_ids @> ARRAY[${from_id}::integer];

UPDATE invasives SET type_id = ${into_id} WHERE type_id = ${from_id};

UPDATE types SET parent_id = (SELECT parent_id FROM types WHERE id = ${from_id})
WHERE id = ${into_id} AND parent_id = ${from_id};

UPDATE types SET parent_id = ${into_id}
WHERE parent_id = ${from_id} AND id <> ${into_id};

DELETE FROM types WHERE id = ${from_id};
