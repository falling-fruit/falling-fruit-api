#!/bin/sh
set -eu

# Path to falling-fruit-web
FALLING_FRUIT_WEB="${1:-}"

# Fetch DATABASE_URL from .env if not set
if [ -z "${DATABASE_URL:-}" ] && [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
: "${DATABASE_URL:?DATABASE_URL must be set}"

# Export types
sql="scripts/export_types.sql"
csv="types.csv"
psql "$DATABASE_URL" --no-psqlrc --quiet --set ON_ERROR_STOP=1 --command "COPY (SELECT * FROM export.types) TO STDOUT WITH (FORMAT csv, HEADER)" > "$csv"
if [ -n "$FALLING_FRUIT_WEB" ]; then
  bzip2 --compress "$csv"
  cp "$csv".bz2 "$FALLING_FRUIT_WEB"/build/
  cp "$csv".bz2 "$FALLING_FRUIT_WEB"/public/
	rm "$csv".bz2
fi

# Export locations
sql="scripts/export_locations.sql"
csv="locations.csv"
psql "$DATABASE_URL" --no-psqlrc --quiet --set ON_ERROR_STOP=1 --command "COPY (SELECT * FROM export.locations) TO STDOUT WITH (FORMAT csv, HEADER)" > "$csv"
if [ -n "$FALLING_FRUIT_WEB" ]; then
  bzip2 --compress "$csv"
  cp "$csv".bz2 "$FALLING_FRUIT_WEB"/build/
  cp "$csv".bz2 "$FALLING_FRUIT_WEB"/public/
  rm "$csv".bz2
fi
