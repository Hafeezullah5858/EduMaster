#!/usr/bin/env sh
set -eu
: "${POSTGRES_DB:?Set POSTGRES_DB}"
: "${POSTGRES_USER:?Set POSTGRES_USER}"
FILE="${1:?Usage: scripts/restore-db.sh path/to/backup.sql.gz}"
[ -f "$FILE" ] || { echo "Backup not found: $FILE" >&2; exit 1; }
echo "WARNING: this replaces data in database '$POSTGRES_DB'."
read -r -p "Type RESTORE to continue: " CONFIRM
[ "$CONFIRM" = RESTORE ] || exit 1
gzip -dc "$FILE" | docker compose -f docker-compose.production.yml exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
