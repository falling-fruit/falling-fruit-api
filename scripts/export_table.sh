#!/bin/sh
set -eu

if [ $# -ne 2 ]; then
  echo "Usage: $0 table_name output_path" >&2
  exit 1
fi

table_name="$1"
target="$2"
case "$table_name" in
  '' | [!a-z_]* | *[!a-z0-9_]*)
    echo "Invalid table name: $table_name" >&2
    exit 1
    ;;
esac

if [ -z "${DATABASE_URL:-}" ] && [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
: "${DATABASE_URL:?DATABASE_URL must be set}"

mkdir -p "$(dirname "$target")"
tmp1="$target.tmp1"
tmp2="$target.tmp2"
trap 'rm -f "$tmp1" "$tmp2"' EXIT

psql "$DATABASE_URL" --no-psqlrc --quiet --set ON_ERROR_STOP=1 \
  --command "COPY (SELECT * FROM public.$table_name) TO STDOUT WITH (FORMAT csv, HEADER)" \
  > "$tmp1"
bzip2 --compress --stdout "$tmp1" > "$tmp2"
mv "$tmp2" "$target"
