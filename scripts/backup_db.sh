#!/bin/sh
set -eu

num_backups=14
backup_dir="backups"
prefix="fallingfruit"
ymd=$(date +%Y%m%d)

# Fetch DATABASE_URL from .env if not set
if [ -z "${DATABASE_URL:-}" ] && [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
: "${DATABASE_URL:?DATABASE_URL must be set}"

# Create backup directory if missing
mkdir -p $backup_dir

# Error if backup file already exists
if [ -f "$backup_dir/$prefix.$ymd.sql" ]; then
  echo "File $backup_dir/$prefix.$ymd.sql already exists"
  exit 1
fi

# Dump database
pg_dump ${DATABASE_URL} --no-owner --format=custom --blobs --verbose --file=$backup_dir/$prefix.$ymd.sql
pushd $backup_dir
rm -f $prefix.latest.sql
ln $prefix.$ymd.sql $prefix.latest.sql
n=0
for i in $(ls -1 *.sql | sort -rn);do
  n=$(($n + 1))
  if [ $n -gt $num_backups ];then
    rm $i
  fi
done
popd
