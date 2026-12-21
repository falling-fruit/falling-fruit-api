-- migrate:up transaction:false
CREATE INDEX CONCURRENTLY IF NOT EXISTS locations_type_ids_gin_idx
  ON locations USING gin (type_ids gin__int_ops);

-- migrate:down transaction:false
DROP INDEX CONCURRENTLY IF EXISTS locations_type_ids_gin_idx;
