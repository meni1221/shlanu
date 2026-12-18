#!/usr/bin/env bash
# Daily encrypted database backup for shlanu (issue #25).
#
# Dumps the production database with pg_dump (custom format), verifies the
# dump is readable, then encrypts it with age to a public recipient key.
# Only the public key is needed here, so the private key never has to live
# in CI: whoever holds it offline is the only one who can restore.
#
# Required environment:
#   BACKUP_DATABASE_URL   Direct (session) connection string for pg_dump.
#                         On Supabase use the "Session pooler" or direct
#                         connection, not the transaction pooler.
#   BACKUP_AGE_RECIPIENT  age public key, e.g. age1....
# Optional:
#   BACKUP_OUTPUT_DIR     Where to write the encrypted file (default: .)
#   PG_DUMP_IMAGE         Docker image providing pg_dump (default:
#                         postgres:17-alpine). Set to "local" to use a
#                         pg_dump already on PATH instead of Docker.
set -euo pipefail

: "${BACKUP_DATABASE_URL:?BACKUP_DATABASE_URL is required}"
: "${BACKUP_AGE_RECIPIENT:?BACKUP_AGE_RECIPIENT is required}"

output_dir="${BACKUP_OUTPUT_DIR:-.}"
pg_image="${PG_DUMP_IMAGE:-postgres:17-alpine}"
mkdir -p "$output_dir"

stamp="$(date -u +%Y%m%d-%H%M%S)"
dump_file="$(mktemp)"
trap 'rm -f "$dump_file"' EXIT
encrypted_file="$output_dir/shlanu-${stamp}.dump.age"

run_pg() {
  if [ "$pg_image" = "local" ]; then
    "$@"
  else
    # Pass the connection string through the environment so it never shows
    # up in the process list, and stream the dump over stdout.
    docker run --rm -i -e BACKUP_DATABASE_URL "$pg_image" "$@"
  fi
}

echo "Dumping database..."
# shellcheck disable=SC2016 # $BACKUP_DATABASE_URL expands inside the container
run_pg sh -c 'pg_dump "$BACKUP_DATABASE_URL" --no-owner --no-privileges --format=custom' \
  > "$dump_file"

if [ ! -s "$dump_file" ]; then
  echo "ERROR: pg_dump produced an empty file" >&2
  exit 1
fi

echo "Verifying dump is readable..."
run_pg pg_restore --list < "$dump_file" > /dev/null

echo "Encrypting with age..."
age --recipient "$BACKUP_AGE_RECIPIENT" --output "$encrypted_file" "$dump_file"

sha256sum "$encrypted_file" > "${encrypted_file}.sha256"
echo "Backup written: $encrypted_file ($(du -h "$encrypted_file" | cut -f1))"
