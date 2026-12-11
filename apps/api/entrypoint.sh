#!/bin/sh
set -eu

# Normalize common copy/paste wrappers without ever printing credentials.
if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is missing. Add the full Neon connection string in the service environment." >&2
  exit 1
fi

DATABASE_URL="$(printf '%s' "$DATABASE_URL" | tr -d '\r\n' | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')"
case "$DATABASE_URL" in
  DATABASE_URL=*) DATABASE_URL="${DATABASE_URL#DATABASE_URL=}" ;;
esac
case "$DATABASE_URL" in
  \"*\") DATABASE_URL="${DATABASE_URL#\"}"; DATABASE_URL="${DATABASE_URL%\"}" ;;
  \'*\') DATABASE_URL="${DATABASE_URL#\'}"; DATABASE_URL="${DATABASE_URL%\'}" ;;
esac

case "$DATABASE_URL" in
  postgresql://*|postgres://*) ;;
  *)
    echo "DATABASE_URL is invalid: expected a full URL beginning with postgresql:// or postgres://." >&2
    echo "In EthioDeploy, paste only the complete Neon connection string as the value (not the DATABASE_URL= label)." >&2
    exit 1
    ;;
esac

export DATABASE_URL
echo "Applying database migrations..."
npx prisma migrate deploy
echo "Starting EduMaster API..."
exec node dist/main.js
