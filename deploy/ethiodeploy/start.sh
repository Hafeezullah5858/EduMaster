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
  postgresql://*|postgres://*) ;;
  *) echo "DATABASE_URL must be a PostgreSQL connection URL (without quotes)." >&2; exit 1 ;;
esac

cd /app/api
echo "Applying EduMaster database migrations..."
npx prisma migrate deploy

# The free container has 256 MB RAM. Keep the API heap smaller and reserve
# more heap for Next.js, whose server-rendered admin page needs more headroom.
# These runtime-only limits do not change builds, migrations, or application data.
export NODE_OPTIONS="--max-old-space-size=80 --max-semi-space-size=4"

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
WEB_PORT="${PORT:-3000}"
echo "Starting EduMaster website on platform port ${WEB_PORT}..."
if [ -r /sys/fs/cgroup/memory.current ]; then
  echo "Container memory before web startup: $(cat /sys/fs/cgroup/memory.current) bytes"
fi
API_SERVER_URL=http://127.0.0.1:4000 NODE_OPTIONS="--max-old-space-size=128 --max-semi-space-size=4" PORT="$WEB_PORT" npm run start -- --hostname 0.0.0.0
