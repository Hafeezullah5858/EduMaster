#!/bin/sh
set -eu

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is missing." >&2
  exit 1
fi

# Accept the connection URL as a plain runtime environment value.
# Do not attempt shell quote parsing here: EthioDeploy already supplies env values
# without surrounding quotes, and malformed case patterns can prevent startup.
DATABASE_URL="$(printf '%s' "$DATABASE_URL" | tr -d '\r\n' | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')"
case "$DATABASE_URL" in
  DATABASE_URL=*) DATABASE_URL="${DATABASE_URL#DATABASE_URL=}" ;;
esac
case "$DATABASE_URL" in
  postgresql://*|postgres://*) ;;
  *) echo "DATABASE_URL must be a PostgreSQL connection URL." >&2; exit 1 ;;
esac
export DATABASE_URL

cd /app/api
echo "Applying EduMaster database migrations..."
npx prisma migrate deploy

echo "Starting EduMaster API on internal port 4000..."
PORT=4000 node dist/main.js &
API_PID=$!
cleanup() {
  kill "$API_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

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
  console.error("API did not become healthy; web server will not start.");
  process.exit(1);
})();
'

cd /app/web
echo "Starting EduMaster website on port 3000..."
API_SERVER_URL=http://127.0.0.1:4000 PORT=3000 npm run start
