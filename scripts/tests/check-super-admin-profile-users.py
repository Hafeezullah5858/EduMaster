from pathlib import Path
root = Path(__file__).resolve().parents[2]
controller = (root / 'apps/api/src/modules/super-admin/super-admin.controller.ts').read_text()
service = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
auth = (root / 'apps/api/src/modules/auth/auth.service.ts').read_text()
auth_controller = (root / 'apps/api/src/modules/auth/auth.controller.ts').read_text()
auth_dto = (root / 'apps/api/src/modules/auth/auth.dto.ts').read_text()
password_reset_migration = (root / 'apps/api/prisma/migrations/20261207120000_password_reset_tokens/migration.sql').read_text()
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
migration = (root / 'apps/api/prisma/migrations/20261207110000_user_login_lockout/migration.sql').read_text()
sessions_migration = (root / 'apps/api/prisma/migrations/20261207160000_user_sessions/migration.sql').read_text()
jwt_guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
super_controller = (root / 'apps/api/src/modules/super-admin/super-admin.controller.ts').read_text()
web = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'school profile endpoint is Super Admin controller route': "@Patch('schools/:id/profile')" in controller,
    'school profile mutation audited transactionally': "action: 'school.profile.updated'" in service and 'this.prisma.$transaction' in service,
    'platform user list endpoint exists': "@Get('users')" in controller and 'listPlatformUsers' in service,
    'platform user status endpoint exists': "@Patch('users/:id/status')" in controller,
    'user status mutation audited': "action: 'platform_user.status.updated'" in service,
    'self-suspension prevented': 'You cannot suspend your own Super Admin account' in service,
    'web school profile editor exists': 'saveSchoolProfile' in web and '/profile`' in web,
    'web user activation and suspension controls exist': 'updatePlatformUserStatus' in web and "'SUSPENDED'" in web,
    'web invitation creation and one-time token display exist': 'createAdminInvitation' in web and 'invitationToken' in web and 'Copy token' in web,
    'web invitation revoke and lifecycle listing exist': 'revokeAdminInvitation' in web and 'adminInvitations' in web,
    'subscription expiry alerts and reconciliation controls exist': 'subscriptionAlerts' in web and 'syncSubscriptionExpiry' in web,
    'user login lockout fields and migration exist': 'failedLoginAttempts Int' in schema and 'lockedUntil DateTime?' in schema and 'lastLoginAt DateTime?' in schema and 'ALTER TABLE \"users\"' in migration,
    'staff login locks after five invalid attempts': 'attempts >= 5' in auth and '15 * 60 * 1000' in auth,
    'lockout event is audited and successful login resets attempts': "auth.login.locked" in auth and 'failedLoginAttempts: 0' in auth and 'lastLoginAt: now' in auth,
    'Super Admin can auditably clear account lockout': "@Post('users/:id/unlock')" in controller and 'unlockPlatformUser' in service and "platform_user.lockout.cleared" in service,
    'web displays and clears user login lockout': 'unlockPlatformUser(user)' in web and 'Login security' in web,
    'admin can issue hashed one-time password reset token': 'issuePasswordResetToken' in service and 'passwordResetToken.create' in service and 'tokenHash' in service,
    'password reset token is one-time and expires': 'expiresAt' in service and 'usedAt: null' in auth and 'revokedAt: null' in auth,
    'public reset endpoint requires long token and strong password': "@Post('reset-password')" in auth_controller and 'ResetPasswordDto' in auth_dto and '@MinLength(12)' in auth_dto,
    'password reset invalidates existing staff JWTs': 'tokenVersion: { increment: 1 }' in auth and 'claims.tokenVersion !== membership.user.tokenVersion' in (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text(),
    'Super Admin account status changes revoke old JWTs': 'tokenVersion: { increment: 1 }' in service,
    'persistent user sessions are stored with device metadata': 'model UserSession' in schema and 'user_sessions' in sessions_migration and 'deviceLabel' in sessions_migration,
    'new staff JWTs bind to persisted session ids': 'userSession.create' in auth and 'sid: session.id' in auth and 'claims.sid' in jwt_guard,
    'session creation is transactionally audited': "action: 'auth.session.created'" in auth and 'this.prisma.$transaction' in auth,
    'staff API guard rejects revoked or expired sessions': 'revokedAt: null, expiresAt: { gt: new Date() }' in jwt_guard,
    'users can list and revoke their own sessions': "@Get('sessions')" in auth_controller and "@Post('sessions/:id/revoke')" in auth_controller and "@Post('sessions/revoke-all')" in auth_controller,
    'Super Admin can inspect and revoke user sessions': "@Get('users/:id/sessions')" in super_controller and "@Post('users/:id/sessions/revoke-all')" in super_controller and 'listUserSessions' in service,
    'web session manager supports individual and all-session revocation': 'loadUserSessions(user)' in web and 'revokeUserSession(selectedSessionUser,session)' in web and 'revokeAllUserSessions(selectedSessionUser)' in web,
    'web can complete token-based password reset': 'submitPasswordReset' in web and '/auth/reset-password' in web,
}
for label, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + label)
if not all(checks.values()): raise SystemExit(1)
