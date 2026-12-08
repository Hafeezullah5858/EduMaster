from pathlib import Path
root = Path(__file__).resolve().parents[2]
auth = (root / "apps/api/src/modules/auth/auth.service.ts").read_text()
controller = (root / "apps/api/src/modules/auth/auth.controller.ts").read_text()
service = (root / "apps/api/src/modules/super-admin/super-admin.service.ts").read_text()
super_controller = (root / "apps/api/src/modules/super-admin/super-admin.controller.ts").read_text()
web = (root / "apps/web/app/page.tsx").read_text()
checks = {
 "unknown account identifiers are hashed": "emailHash: createHash('sha256')" in auth,
 "portal identifiers are hashed": "identifierHash: createHash('sha256')" in auth,
 "staff failed login is audited": "action: 'auth.login.failed'" in auth,
 "staff successful login is audited": "auth.login.succeeded" in auth,
 "portal failures and successes are audited": "auth.portal_login.failed" in auth and "auth.portal_login.succeeded" in auth,
 "MFA failures are audited": "auth.mfa.failed" in auth,
 "staff session stores request IP": "ipAddress: ipAddress?.slice(0, 64)" in auth,
 "login controllers pass request IP": "req.ip" in controller,
 "Super Admin security overview endpoint exists": "@Get('security/overview')" in super_controller,
 "security endpoint explicitly enforces Super Admin": "this.assertSuperAdmin(user.role);\n    return this.service.securityOverview();" in super_controller,
 "overview is bounded to recent events": "take: 100" in service and "24 * 60 * 60 * 1000" in service,
 "overview counts failed and successful events": "failedLogins" in service and "successfulLogins" in service,
 "Super Admin UI displays security metrics": "Login Security Overview" in web and "Failed portal logins" in web,
 "Super Admin UI displays recent events": "securityOverview?.recentEvents" in web,
 "existing session revocation controls remain available": "revokeAllUserSessions" in web and "sessions/:sessionId/revoke" in super_controller,
}
for label, ok in checks.items(): print(("PASS" if ok else "FAIL") + " " + label)
if not all(checks.values()): raise SystemExit(1)
print(f"{len(checks)}/{len(checks)} checks passed")
