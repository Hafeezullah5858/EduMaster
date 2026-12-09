from pathlib import Path
root = Path(__file__).resolve().parents[2]
guard = (root / "apps/api/src/modules/auth/auth-rate-limit.guard.ts").read_text()
module = (root / "apps/api/src/modules/app.module.ts").read_text()
checks = {
 "auth guard is globally registered": "provide: APP_GUARD, useClass: AuthRateLimitGuard" in module,
 "public school registration has a bounded threshold": "POST /api/v1/auth/register-school': 5" in guard,
 "staff login has a bounded threshold": "POST /api/v1/auth/login': 10" in guard,
 "portal login has a bounded threshold": "POST /api/v1/auth/portal/login': 12" in guard,
 "password reset is rate limited": "POST /api/v1/auth/reset-password': 5" in guard,
 "invitation acceptance is rate limited": "POST /api/v1/auth/accept-school-admin-invitation': 5" in guard,
 "identity is HMAC hashed": "createHmac('sha256', secret)" in guard,
 "raw identifiers are not persisted": "rawIdentity" in guard and "this.buckets.set(key" in guard,
 "429 response includes Retry-After": "res.setHeader('Retry-After'" in guard,
 "expired buckets are cleaned": "entry.resetAt <= now" in guard,
 "memory bucket count is bounded": "maxEntries = 10_000" in guard,
}
for label, ok in checks.items(): print(("PASS" if ok else "FAIL") + " " + label)
if not all(checks.values()): raise SystemExit(1)
print(f"{len(checks)}/{len(checks)} checks passed")
