#!/usr/bin/env bash
# Restore a custom-format dump into a separately prepared EMPTY target database.
set -Eeuo pipefail
umask 077

DUMP="${1:?Usage: scripts/restore-postgres.sh path/to/backup.dump}"
: "${RESTORE_DATABASE_URL:?Set RESTORE_DATABASE_URL to a separate empty target database}"
[[ -f "$DUMP" && -s "$DUMP" ]] || { echo 'Backup file missing or empty.' >&2; exit 1; }
command -v pg_restore >/dev/null 2>&1 || { echo 'pg_restore is required.' >&2; exit 127; }
command -v sha256sum >/dev/null 2>&1 || { echo 'sha256sum is required.' >&2; exit 127; }

if [[ -f "$DUMP.sha256" ]]; then
  (cd "$(dirname "$DUMP")" && sha256sum --check "$(basename "$DUMP").sha256")
else
  echo 'No checksum sidecar found; refusing unverified restore.' >&2
  exit 1
fi
pg_restore --list "$DUMP" >/dev/null
printf 'This restores into the target database specified by RESTORE_DATABASE_URL.\n'
printf 'The target must be a separate, EMPTY database. Existing objects may cause restore failure.\n'
read -r -p 'Type RESTORE-TO-EMPTY-DB to continue: ' CONFIRM
[[ "$CONFIRM" == 'RESTORE-TO-EMPTY-DB' ]] || { echo 'Cancelled.'; exit 1; }
pg_restore --exit-on-error --no-owner --no-acl --dbname="$RESTORE_DATABASE_URL" "$DUMP"
echo 'Restore command completed. Run application-level integrity checks before switching traffic.'
