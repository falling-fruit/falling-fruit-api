WITH cells AS (
  SELECT
    SUM(count)::integer AS count,
    SUM(count * x) / SUM(count) AS x,
    SUM(count * y) / SUM(count) AS y
  FROM clusters
  WHERE ${where:raw}
  GROUP BY geohash
), gridded AS (
  SELECT
    *,
    floor((x / ${circumference} + 0.5) * power(2, ${zoom}))::integer AS xi,
    floor((y / ${circumference} + 0.5) * power(2, ${zoom}))::integer AS yi
  FROM cells
), visible AS (
  SELECT * FROM gridded WHERE ${cells:raw}
), sparse AS (
  SELECT
    (xi / power(2, ${zoom}) - 0.5) * 360 AS min_lng,
    ((xi + 1) / power(2, ${zoom}) - 0.5) * 360 AS max_lng,
    360 / pi() * atan(exp((yi / power(2, ${zoom}) - 0.5) * 2 * pi())) - 90 AS min_lat,
    360 / pi() * atan(exp(((yi + 1) / power(2, ${zoom}) - 0.5) * 2 * pi())) - 90 AS max_lat
  FROM visible
  WHERE count <= ${per_cell}
)
SELECT
  'cluster' AS kind,
  NULL::integer AS id,
  ST_X(ST_Transform(ST_SetSRID(ST_Point(x, y), 3857), 4326)) AS lng,
  ST_Y(ST_Transform(ST_SetSRID(ST_Point(x, y), 3857), 4326)) AS lat,
  NULL::integer[] AS type_ids,
  count,
  NULL::boolean AS in_list
FROM visible
WHERE count > ${per_cell}
UNION ALL
SELECT 'location', l.id, l.lng, l.lat, l.type_ids, 1, l.in_list
FROM sparse AS c
CROSS JOIN LATERAL (
  SELECT id, lng, lat, type_ids ${in_list:raw}
  FROM locations
  WHERE
    NOT hidden
    AND location::geometry && ST_MakeEnvelope(c.min_lng, c.min_lat, c.max_lng, c.max_lat, 4326)
    AND lng >= c.min_lng AND lng < c.max_lng
    AND lat >= c.min_lat AND lat < c.max_lat
    ${filters:raw}
  ORDER BY id
  LIMIT ${per_cell}
) AS l
