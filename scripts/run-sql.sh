#!/bin/sh

set -eu

# Require SQL file argument
if [ -z "${1:-}" ]; then
  echo "Usage: $0 path/to/file.sql" >&2
  exit 1
fi
SQL_FILE="$1"

# Fetch DATABASE_URL from .env if not set
if [ -z "${DATABASE_URL:-}" ] && [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
: "${DATABASE_URL:?DATABASE_URL must be set}"

exec psql "$DATABASE_URL" -X -f "$SQL_FILE"
