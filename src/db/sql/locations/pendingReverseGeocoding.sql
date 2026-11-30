SELECT id, lat, lng
FROM locations
WHERE address IS NULL
  AND lat IS NOT NULL
  AND lng IS NOT NULL
  AND hidden IS NOT TRUE
ORDER BY updated_at DESC
LIMIT ${limit}
