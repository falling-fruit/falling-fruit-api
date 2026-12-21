#!/bin/sh
set -eu

BASE_URL="${1:-https://fallingfruit.org}"

log() {
  printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"
}

if [ -z "${DATABASE_URL:-}" ] && [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
: "${DATABASE_URL:?DATABASE_URL must be set}"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

log "Migrating database"
yarn dbmate up

log "Downloading $BASE_URL/types.csv.bz2"
curl --fail --location --silent --show-error "$BASE_URL/types.csv.bz2" --output "$tmp/types.csv.bz2"
log "Downloading $BASE_URL/locations.csv.bz2"
curl --fail --location --silent --show-error "$BASE_URL/locations.csv.bz2" --output "$tmp/locations.csv.bz2"

types_cols="$(bzcat "$tmp/types.csv.bz2" | head -n 1)"
locations_cols="$(bzcat "$tmp/locations.csv.bz2" | head -n 1)"

log "Importing into $(psql "$DATABASE_URL" --no-psqlrc --tuples-only --no-align --command 'SELECT current_database()')"
psql "$DATABASE_URL" --no-psqlrc --single-transaction --set ON_ERROR_STOP=1 \
  --command "CREATE TEMP TABLE staging_types (LIKE export.types)" \
  --command "CREATE TEMP TABLE staging_locations (LIKE export.locations)" \
  --command "\\copy staging_types ($types_cols) FROM PROGRAM 'bzcat $tmp/types.csv.bz2' WITH (FORMAT csv, HEADER)" \
  --command "\\copy staging_locations ($locations_cols) FROM PROGRAM 'bzcat $tmp/locations.csv.bz2' WITH (FORMAT csv, HEADER)" \
  --file - <<'SQL'
\timing on
\echo `date -u +%Y-%m-%dT%H:%M:%SZ` Unexporting types
INSERT INTO public.types (
  id, parent_id, scientific_name, scientific_synonyms, taxonomic_rank,
  en_name, en_synonyms, wikipedia_url,
  ar_name, cs_name, de_name, el_name, es_name, fr_name, he_name, it_name,
  ja_name, nl_name, pl_name, pt_name, ru_name, sk_name, sv_name, tr_name,
  uk_name, vi_name, zh_hans_name, zh_hant_name, category_mask, pending
)
SELECT
  id,
  parent_id,
  scientific_name,
  scientific_synonyms,
  array_position(ARRAY['Polyphyletic', 'Kingdom', 'Phylum', 'Class', 'Order', 'Family',
                       'Genus', 'Multispecies', 'Species', 'Subspecies'], taxonomic_rank) - 1,
  en_name,
  en_synonyms,
  en_wikipedia_url,
  ar_name, cs_name, de_name, el_name, es_name, fr_name, he_name, it_name,
  ja_name, nl_name, pl_name, pt_name, ru_name, sk_name, sv_name, tr_name,
  uk_name, vi_name, zh_hans_name, zh_hant_name,
  (CASE WHEN category_mask ~ 'forager' THEN 1 ELSE 0 END
   | CASE WHEN category_mask ~ 'freegan' THEN 2 ELSE 0 END
   | CASE WHEN category_mask ~ 'honeybee' THEN 4 ELSE 0 END
   | CASE WHEN category_mask ~ 'grafter' THEN 8 ELSE 0 END),
  pending::boolean
FROM staging_types
ON CONFLICT (id) DO NOTHING;

\echo `date -u +%Y-%m-%dT%H:%M:%SZ` Creating imports
INSERT INTO public.imports (id, name)
SELECT DISTINCT
  substring(import_link FROM '[0-9]+$')::integer,
  'Import ' || substring(import_link FROM '[0-9]+$')
FROM staging_locations
WHERE import_link IS NOT NULL
ON CONFLICT (id) DO NOTHING;

\echo `date -u +%Y-%m-%dT%H:%M:%SZ` Unexporting locations
INSERT INTO public.locations (
  id, type_ids, lat, lng, unverified, description, season_start, season_stop,
  no_season, author, address, created_at, updated_at, access, import_id,
  original_ids, hidden, location
)
SELECT
  id,
  string_to_array(type_ids, ', ')::integer[],
  lat::double precision,
  lng::double precision,
  unverified::boolean,
  description,
  array_position(ARRAY['January', 'February', 'March', 'April', 'May', 'June', 'July',
                       'August', 'September', 'October', 'November', 'December'], season_start) - 1,
  array_position(ARRAY['January', 'February', 'March', 'April', 'May', 'June', 'July',
                       'August', 'September', 'October', 'November', 'December'], season_stop) - 1,
  no_season::boolean,
  author,
  address,
  replace(created_at, ' UTC', '')::timestamp,
  replace(updated_at, ' UTC', '')::timestamp,
  array_position(ARRAY['Added by owner', 'Permitted by owner', 'Public',
                       'Private but overhanging', 'Private'], access) - 1,
  substring(import_link FROM '[0-9]+$')::integer,
  string_to_array(original_ids, ', '),
  hidden::boolean,
  ST_SetSRID(ST_MakePoint(lng::double precision, lat::double precision), 4326)::geography
FROM staging_locations
ON CONFLICT (id) DO NOTHING;

\echo `date -u +%Y-%m-%dT%H:%M:%SZ` Resetting sequences
SELECT setval('public.types_id_seq', COALESCE(max(id), 0) + 1, false) FROM public.types;
SELECT setval('public.locations_id_seq', COALESCE(max(id), 0) + 1, false) FROM public.locations;
SELECT setval('public.imports_id_seq', COALESCE(max(id), 0) + 1, false) FROM public.imports;
SQL

log "Regenerating clusters"
yarn clusters:regenerate
log "Done"
