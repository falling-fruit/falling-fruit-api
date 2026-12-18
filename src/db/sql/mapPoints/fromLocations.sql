WITH pts AS (
  SELECT
    id, lng, lat, type_ids,
    floor((lng / 360.0 + 0.5) * power(2, ${zoom}))::integer AS xi,
    floor((ln(tan((lat + 90) * pi() / 360)) / (2 * pi()) + 0.5) * power(2, ${zoom}))::integer AS yi
  FROM locations
  WHERE ${where:raw}
), counted AS (
  SELECT
    *,
    count(*) OVER (PARTITION BY xi, yi) AS n
  FROM pts
  WHERE ${cells:raw}
)
SELECT
  'cluster' AS kind,
  NULL::integer AS id,
  avg(lng) AS lng,
  avg(lat) AS lat,
  NULL::integer[] AS type_ids,
  count(*) AS count,
  NULL::boolean AS in_list
FROM counted
WHERE n > ${per_cell}
GROUP BY xi, yi
UNION ALL
SELECT 'location', id, lng, lat, type_ids, 1 ${in_list:raw}
FROM counted AS locations
WHERE n <= ${per_cell}
