#!/usr/bin/env bash
# Verified PostgreSQL custom-format backup. Run from a host with pg_dump/pg_restore.
set -Eeuo pipefail
umask 077

: "${DIRECT_URL:=${DATABASE_URL:-}}"
: "${DIRECT_URL:?Set DIRECT_URL (direct PostgreSQL URI; never commit it)}"

BACKUP_DIR="${EDUMASTER_BACKUP_DIR:-./backups}"
RETENTION_DAYS="${EDUMASTER_BACKUP_RETENTION_DAYS:-14}"
OFFSITE_REMOTE="${EDUMASTER_BACKUP_RCLONE_REMOTE:-}"
STATUS_FILE="${EDUMASTER_BACKUP_STATUS_FILE:-$BACKUP_DIR/backup-status.json}"
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

for cmd in pg_dump pg_restore sha256sum date find; do
  command -v "$cmd" >/dev/null 2>&1 || { echo "ERROR: $cmd is required" >&2; exit 127; }
done
[[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]] && (( RETENTION_DAYS >= 1 )) || { echo 'ERROR: retention days must be an integer >= 1' >&2; exit 2; }

LOCK_FILE="$BACKUP_DIR/.backup.lock"
exec 9>"$LOCK_FILE"
if ! flock -n 9; then echo 'Backup already running; exiting.'; exit 0; fi

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BASE="edumaster-postgres-$STAMP"
TMP="$BACKUP_DIR/.$BASE.dump.partial"
DUMP="$BACKUP_DIR/$BASE.dump"
CHECKSUM="$DUMP.sha256"
MANIFEST="$DUMP.json"
write_status() {
  local status="$1" message="$2" now tmp
  now="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  tmp="$STATUS_FILE.tmp"
  printf '{"status":"%s","checkedAt":"%s","backupFile":"%s","message":"%s"}\n' \
    "$status" "$now" "${DUMP##*/}" "${message//\"/\\\"}" > "$tmp"
  chmod 600 "$tmp"
  mv -f "$tmp" "$STATUS_FILE"
}
on_failure() {
  local code=$?
  rm -f "$TMP"
  write_status failed "Backup failed (exit $code); inspect server logs."
  exit "$code"
}
trap on_failure ERR

pg_dump --format=custom --no-owner --no-acl --file="$TMP" "$DIRECT_URL"
[[ -s "$TMP" ]]
# Listing the archive validates that pg_restore can read its catalog before promotion.
pg_restore --list "$TMP" >/dev/null
mv "$TMP" "$DUMP"
(cd "$BACKUP_DIR" && sha256sum "${DUMP##*/}" > "${CHECKSUM##*/}")
chmod 600 "$DUMP" "$CHECKSUM"
BYTES="$(wc -c < "$DUMP" | tr -d ' ')"
SHA="$(awk '{print $1}' "$CHECKSUM")"
printf '{"createdAt":"%s","format":"postgres-custom","file":"%s","sizeBytes":%s,"sha256":"%s","verified":"pg_restore --list"}\n' \
  "$STAMP" "${DUMP##*/}" "$BYTES" "$SHA" > "$MANIFEST"
chmod 600 "$MANIFEST"

# Optional off-site destination must be an rclone crypt remote, not a plain bucket.
if [[ -n "$OFFSITE_REMOTE" ]]; then
  command -v rclone >/dev/null 2>&1 || { echo 'ERROR: rclone remote configured but rclone is not installed' >&2; false; }
  rclone copyto "$DUMP" "$OFFSITE_REMOTE/${DUMP##*/}"
  rclone copyto "$CHECKSUM" "$OFFSITE_REMOTE/${CHECKSUM##*/}"
  rclone copyto "$MANIFEST" "$OFFSITE_REMOTE/${MANIFEST##*/}"
fi

# Retain local verified dumps; do not prune the current dump or any partial run.
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'edumaster-postgres-*.dump' -mtime "+$RETENTION_DAYS" -print -delete
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'edumaster-postgres-*.dump.sha256' -o -name 'edumaster-postgres-*.dump.json' \) -mtime "+$RETENTION_DAYS" -delete
write_status succeeded "Verified backup created; $BYTES bytes; SHA-256 $SHA."
trap - ERR
printf 'Verified backup: %s\nChecksum: %s\nManifest: %s\n' "$DUMP" "$CHECKSUM" "$MANIFEST"
