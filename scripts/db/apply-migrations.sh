#!/usr/bin/env bash
set -euo pipefail

: "${DIRECT_URL:=${DATABASE_URL:-}}"
: "${DIRECT_URL:?Set DIRECT_URL (direct or session-pooler URI) for migrations}"
command -v psql >/dev/null 2>&1 || { echo "ERROR: psql is required" >&2; exit 127; }
command -v npx >/dev/null 2>&1 || { echo "ERROR: Node.js/npm (npx) is required" >&2; exit 127; }

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_DIR="$(cd "$SCRIPT_DIR/../../apps/api" && pwd)"
cd "$API_DIR"

# Take a verified, checksum-protected snapshot before every migration attempt.
"$SCRIPT_DIR/backup-postgres.sh"

# Prisma deploy applies only committed migrations. Existing databases must have
# the baseline resolved as applied only after an operator verifies equivalence.
npx prisma migrate deploy
psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f prisma/preflight/verify_base_schema.sql
npx prisma generate

echo "Migrations, read-only core-schema preflight, and Prisma Client generation completed."
