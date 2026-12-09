from pathlib import Path

root = Path(__file__).resolve().parents[2]
page = (root / "apps/web/app/page.tsx").read_text()
proxy_path = root / "apps/web/app/api/v1/[...path]/route.ts"
proxy = proxy_path.read_text()
blueprint = (root / "render.yaml").read_text()
dockerfile = (root / "apps/web/Dockerfile").read_text()
compose = (root / "docker-compose.production.yml").read_text()
web_dockerignore = (root / "apps/web/.dockerignore").read_text()
api_dockerignore = (root / "apps/api/.dockerignore").read_text()

checks = {
    "browser uses same-origin versioned API path": "const API = '/api/v1';" in page,
    "runtime API proxy route exists": proxy_path.is_file(),
    "proxy requires runtime API origin": "process.env.API_SERVER_URL" in proxy,
    "proxy forwards bearer authorization": "'authorization'" in proxy,
    "proxy forwards query strings": "request.nextUrl.search" in proxy,
    "proxy supports write methods": "export const POST = proxy" in proxy and "export const PUT = proxy" in proxy and "export const DELETE = proxy" in proxy,
    "proxy reports missing configuration clearly": "API_SERVER_URL is not configured" in proxy,
    "Render web service declares runtime API origin": "key: API_SERVER_URL" in blueprint,
    "legacy mismatched public API variable is removed": "NEXT_PUBLIC_API_BASE_URL" not in blueprint and "NEXT_PUBLIC_API_URL" not in page,
    "Docker build creates optional public asset directory": "RUN mkdir -p public && npm run build" in dockerfile,
    "Compose configures API origin at runtime": "API_SERVER_URL: http://api:4000" in compose and "NEXT_PUBLIC_API_BASE_URL" not in compose,
    "web Docker context excludes secrets and build output": ".env.*" in web_dockerignore and "node_modules" in web_dockerignore and ".next" in web_dockerignore,
    "API Docker context excludes secrets and build output": ".env.*" in api_dockerignore and "node_modules" in api_dockerignore and "dist" in api_dockerignore,
}
for label, ok in checks.items():
    print(("PASS " if ok else "FAIL ") + label)
if not all(checks.values()):
    raise SystemExit(1)
print(f"{len(checks)}/{len(checks)} checks passed")
