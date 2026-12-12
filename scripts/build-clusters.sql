\set ON_ERROR_STOP on

BEGIN;

-- Pause location writes
LOCK TABLE locations IN SHARE ROW EXCLUSIVE MODE;

-- Aggregate at zoom 14 before expanding ancestors to limit the intermediate rows.
-- Keep sums in double precision until writing the real-valued centroids.
-- 6378137: Earth radius in meters
CREATE TEMP TABLE cluster_leaves ON COMMIT DROP AS
WITH projected AS (
  SELECT
    (lng / 360.0) * (2 * pi() * 6378137) AS x,
    ln(tan((lat + 90) * (pi() / 360))) * 6378137 AS y,
    muni,
    type_ids
  FROM locations
  WHERE
    NOT hidden
    AND lat IS NOT NULL
    AND lng IS NOT NULL
), cells AS (
  SELECT *,
    floor((x + pi() * 6378137) / ((2 * pi() * 6378137) / (2 ^ 14)))::integer AS xi,
    floor((y + pi() * 6378137) / ((2 * pi() * 6378137) / (2 ^ 14)))::integer AS yi
  FROM projected
)
SELECT
  xi,
  yi,
  type_id,
  muni,
  count(*) AS count,
  sum(x) AS sum_x,
  sum(y) AS sum_y
FROM cells
CROSS JOIN LATERAL unnest(type_ids) AS t(type_id)
WHERE type_id IS NOT NULL
GROUP BY xi, yi, type_id, muni;

-- Interleave the 15-bit x and y indices to build the 30-character binary hash
-- (the leading pair represents zoom 0).
CREATE TEMP TABLE cluster_level ON COMMIT DROP AS
SELECT
  ((x4.bits << 1) | y4.bits)::bit(30)::text AS geohash,
  type_id,
  muni,
  count,
  sum_x,
  sum_y
FROM cluster_leaves
-- Progressively spread xi and yi bits to interleave them
-- Alternating 8-bit blocks
CROSS JOIN LATERAL (SELECT (xi | (xi << 8)) & X'00FF00FF'::integer AS bits) x1
-- Alternating 4-bit blocks
CROSS JOIN LATERAL (SELECT (x1.bits | (x1.bits << 4)) & X'0F0F0F0F'::integer AS bits) x2
-- Alternating 2-bit blocks
CROSS JOIN LATERAL (SELECT (x2.bits | (x2.bits << 2)) & X'33333333'::integer AS bits) x3
-- Alternating 1-bit blocks
CROSS JOIN LATERAL (SELECT (x3.bits | (x3.bits << 1)) & X'55555555'::integer AS bits) x4
CROSS JOIN LATERAL (SELECT (yi | (yi << 8)) & X'00FF00FF'::integer AS bits) y1
CROSS JOIN LATERAL (SELECT (y1.bits | (y1.bits << 4)) & X'0F0F0F0F'::integer AS bits) y2
CROSS JOIN LATERAL (SELECT (y2.bits | (y2.bits << 2)) & X'33333333'::integer AS bits) y3
CROSS JOIN LATERAL (SELECT (y3.bits | (y3.bits << 1)) & X'55555555'::integer AS bits) y4;

DROP TABLE cluster_leaves;

CREATE TEMP TABLE cluster_result (
  geohash text NOT NULL,
  type_id integer NOT NULL,
  muni boolean NOT NULL,
  zoom integer NOT NULL,
  x real NOT NULL,
  y real NOT NULL,
  count integer NOT NULL
) ON COMMIT DROP;

-- Aggregate each level from its children to process cells only once.
-- Retain double-precision sums between levels.
DO $$
DECLARE
  level integer;
BEGIN
  FOR level IN REVERSE 14..0 LOOP
    INSERT INTO cluster_result (geohash, type_id, muni, zoom, x, y, count)
    SELECT geohash, type_id, muni, level,
           (sum_x / count)::real, (sum_y / count)::real, count::integer
    FROM cluster_level;

    IF level > 0 THEN
      CREATE TEMP TABLE cluster_parent ON COMMIT DROP AS
      SELECT left(geohash, length(geohash) - 2) AS geohash, type_id, muni,
             sum(count)::bigint AS count, sum(sum_x) AS sum_x, sum(sum_y) AS sum_y
      FROM cluster_level
      GROUP BY left(geohash, length(geohash) - 2), type_id, muni;
      DROP TABLE cluster_level;
      ALTER TABLE cluster_parent RENAME TO cluster_level;
    END IF;
  END LOOP;
END
$$;

-- Keep the existing table, indexes, privileges and dependencies.
TRUNCATE clusters RESTART IDENTITY;
INSERT INTO clusters (geohash, type_id, muni, zoom, x, y, count, created_at, updated_at)
SELECT
  geohash,
  type_id,
  muni,
  zoom,
  x,
  y,
  count,
  transaction_timestamp() AT TIME ZONE 'UTC',
  transaction_timestamp() AT TIME ZONE 'UTC'
FROM cluster_result;

ANALYZE clusters;
COMMIT;
