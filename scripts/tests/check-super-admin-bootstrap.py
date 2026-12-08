from pathlib import Path
root = Path(__file__).resolve().parents[2]
script = (root / 'scripts/bootstrap-super-admin.mjs').read_text()
package = (root / 'apps/api/package.json').read_text()
checks = {
    'bootstrap requires an explicit email and name': 'SUPER_ADMIN_EMAIL' in script and 'SUPER_ADMIN_NAME' in script,
    'new bootstrap password must be strong and explicit': 'SUPER_ADMIN_PASSWORD' in script and 'password.length < 12' in script,
    'no default password is embedded': 'password123' not in script.lower() and 'admin123' not in script.lower(),
    'platform school is provisioned idempotently': 'school.upsert' in script and 'edumaster-platform' in script,
    'Super Admin membership is provisioned idempotently': 'schoolMembership.upsert' in script and 'schoolId_userId_role' in script and "role: 'super_admin'" in script,
    'existing password changes require explicit reset flag': "SUPER_ADMIN_RESET_PASSWORD === '1'" in script,
    'password reset revokes existing sessions': 'userSession.updateMany' in script and 'tokenVersion' in script,
    'bootstrap resolves API dependencies from the API workspace': 'createRequire' in script and "../apps/api/package.json" in script,
    'bootstrap action is audited': "platform.super_admin.bootstrap" in script,
    'npm bootstrap command is registered': 'bootstrap:super-admin' in package,
}
for label, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + label)
if not all(checks.values()): raise SystemExit(1)
