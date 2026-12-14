#!/bin/sh
set -eu

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is missing." >&2
  exit 1
fi

# EthioDeploy environment variables should contain the raw PostgreSQL URL,
# without surrounding quotation marks or a DATABASE_URL= prefix.
DATABASE_URL="$(printf '%s' "$DATABASE_URL" | tr -d '\r\n' | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')"
case "$DATABASE_URL" in
  DATABASE_URL=*) DATABASE_URL="${DATABASE_URL#DATABASE_URL=}" ;;
esac
export DATABASE_URL

case "$DATABASE_URL" in
  postgres://*) ;;
  postgresql://*) ;;
  *)
    echo "DATABASE_URL must be a PostgreSQL connection URL (without quotes)." >&2
    exit 1
    ;;
esac

# Start the public web server first. EthioDeploy allows only 30 seconds for
# its HTTP health check; database migrations and API startup must not consume
# that window before Next.js gets a chance to listen on the platform port.
cd /app/web
WEB_PORT="${PORT:-3000}"
echo "Starting EduMaster website first on platform port ${WEB_PORT}..."
API_SERVER_URL=http://127.0.0.1:4000 NODE_OPTIONS="--max-old-space-size=128 --max-semi-space-size=4" PORT="$WEB_PORT" npm run start -- --hostname 0.0.0.0 &
WEB_PID=$!
API_PID=""

cleanup() {
  if [ -n "$API_PID" ]; then
    kill "$API_PID" 2>/dev/null || true
  fi
  if [ -n "$WEB_PID" ]; then
    kill "$WEB_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

# Keep the API's memory ceiling lower than the web process in the 256 MB
# free container. Migrations run only after the web server has been launched.
export NODE_OPTIONS="--max-old-space-size=80 --max-semi-space-size=4"
cd /app/api
echo "Applying EduMaster database migrations..."
npx prisma migrate deploy

echo "Starting EduMaster API on internal port 4000..."
PORT=4000 node dist/main.js &
API_PID=$!

echo "Waiting for API health endpoint..."
node -e '
const url = "http://127.0.0.1:4000/api/v1/health";
let attempts = 0;
(async function waitForApi() {
  while (attempts < 60) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (response.ok) process.exit(0);
    } catch {}
    attempts++;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  console.error("API did not become healthy; web server is running but API startup failed.");
  process.exit(1);
})();
'

echo "EduMaster API is healthy; web server remains on port ${WEB_PORT}."
wait "$WEB_PID"
