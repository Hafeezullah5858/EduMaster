#!/usr/bin/env bash
set -euo pipefail

: "${DIRECT_URL:=${DATABASE_URL:-}}"
: "${DIRECT_URL:?Set DIRECT_URL (direct or session-pooler URI) for backups}"
command -v pg_dump >/dev/null 2>&1 || { echo "ERROR: pg_dump is required" >&2; exit 127; }
command -v sha256sum >/dev/null 2>&1 || { echo "ERROR: sha256sum is required" >&2; exit 127; }

BACKUP_DIR="${EDUMASTER_BACKUP_DIR:-./backups}"
umask 077
mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_FILE="$BACKUP_DIR/edumaster-postgres-$STAMP.dump"

pg_dump --format=custom --no-owner --no-acl --file="$BACKUP_FILE" "$DIRECT_URL"
(cd "$BACKUP_DIR" && sha256sum "$(basename "$BACKUP_FILE")" > "$(basename "$BACKUP_FILE").sha256")
chmod 600 "$BACKUP_FILE" "$BACKUP_FILE.sha256"
echo "Backup created: $BACKUP_FILE"
echo "Checksum created: $BACKUP_FILE.sha256"
