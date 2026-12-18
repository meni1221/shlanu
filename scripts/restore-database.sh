#!/usr/bin/env bash
# Restore an encrypted shlanu backup created by scripts/backup-database.sh.
#
# Usage:
#   BACKUP_AGE_IDENTITY=/path/to/age-key.txt \
#   RESTORE_DATABASE_URL=postgresql://... \
#   scripts/restore-database.sh shlanu-20261218-020000.dump.age
#
# The restore REPLACES the contents of the target database (--clean).
# Always restore into a scratch database first and check the data before
# pointing this at production. Type the target host to confirm.
set -euo pipefail

backup_file="${1:?Usage: restore-database.sh <backup.dump.age>}"
: "${BACKUP_AGE_IDENTITY:?BACKUP_AGE_IDENTITY (path to the age private key file) is required}"
: "${RESTORE_DATABASE_URL:?RESTORE_DATABASE_URL is required}"
pg_image="${PG_DUMP_IMAGE:-postgres:17-alpine}"

if [ -f "${backup_file}.sha256" ]; then
  echo "Verifying checksum..."
  (cd "$(dirname "$backup_file")" && sha256sum --check "$(basename "$backup_file").sha256")
fi

target_host="$(printf '%s' "$RESTORE_DATABASE_URL" | sed -nE 's#^[a-z]+://[^@]*@([^:/?]+).*#\1#p')"
target_host="${target_host:-local}"
echo "This will REPLACE all data in: $target_host"
printf 'Type the host name to continue: '
read -r confirmation
if [ "$confirmation" != "$target_host" ]; then
  echo "Aborted." >&2
  exit 1
fi

dump_file="$(mktemp)"
trap 'rm -f "$dump_file"' EXIT

echo "Decrypting..."
age --decrypt --identity "$BACKUP_AGE_IDENTITY" --output "$dump_file" "$backup_file"

echo "Restoring..."
if [ "$pg_image" = "local" ]; then
  pg_restore --dbname="$RESTORE_DATABASE_URL" --clean --if-exists --no-owner --no-privileges "$dump_file"
else
  # shellcheck disable=SC2016 # $RESTORE_DATABASE_URL expands inside the container
  docker run --rm -i -e RESTORE_DATABASE_URL "$pg_image" \
    sh -c 'pg_restore --dbname="$RESTORE_DATABASE_URL" --clean --if-exists --no-owner --no-privileges' \
    < "$dump_file"
fi

echo "Restore complete. Verify row counts and log in before trusting it."
