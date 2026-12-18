-- migrate:up transaction:false
CREATE INDEX CONCURRENTLY IF NOT EXISTS locations_location_geometry_idx
  ON locations USING gist ((location::geometry));

-- migrate:down transaction:false
DROP INDEX CONCURRENTLY IF EXISTS locations_location_geometry_idx;
