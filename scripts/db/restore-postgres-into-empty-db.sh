#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to a newly provisioned EMPTY target database}"
BACKUP_FILE="${1:?Usage: DATABASE_URL=<empty-target> $0 <backup.dump> }"
command -v pg_restore >/dev/null 2>&1 || { echo "ERROR: pg_restore is required" >&2; exit 127; }
command -v psql >/dev/null 2>&1 || { echo "ERROR: psql is required" >&2; exit 127; }
command -v sha256sum >/dev/null 2>&1 || { echo "ERROR: sha256sum is required" >&2; exit 127; }

if [[ ! -f "$BACKUP_FILE" || ! -f "$BACKUP_FILE.sha256" ]]; then
  echo "ERROR: backup file or checksum sidecar is missing" >&2
  exit 2
fi
(cd "$(dirname "$BACKUP_FILE")" && sha256sum --check "$(basename "$BACKUP_FILE").sha256")

TABLE_COUNT="$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -Atqc "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")"
if [[ "$TABLE_COUNT" != "0" ]]; then
  echo "ERROR: target database is not empty (public tables found); refusing to overwrite data" >&2
  exit 3
fi

pg_restore --exit-on-error --no-owner --no-acl --dbname "$DATABASE_URL" "$BACKUP_FILE"
echo "Restore completed into the previously empty target database. Verify application access before switching production traffic."
