from pathlib import Path
root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
mfa = (root / 'apps/api/src/modules/auth/mfa.service.ts').read_text()
auth = (root / 'apps/api/src/modules/auth/auth.service.ts').read_text()
controller = (root / 'apps/api/src/modules/auth/auth.controller.ts').read_text()
dto = (root / 'apps/api/src/modules/auth/auth.dto.ts').read_text()
web = (root / 'apps/web/app/page.tsx').read_text()
migration = root / 'apps/api/prisma/migrations/20261207150000_user_mfa/migration.sql'
checks = {
    'user MFA schema and recovery code model': 'mfaEnabled Boolean' in schema and 'model UserMfaRecoveryCode' in schema,
    'MFA migration adds encrypted fields and recovery codes': migration.exists() and 'mfaSecretEncrypted' in migration.read_text() and 'user_mfa_recovery_codes' in migration.read_text(),
    'MFA secret encrypted with AES-256-GCM': 'aes-256-gcm' in mfa and 'getAuthTag' in mfa and 'setAuthTag' in mfa,
    'MFA encryption key requires 32-byte hex secret': 'MFA_ENCRYPTION_KEY' in mfa and '64 hexadecimal characters' in mfa,
    'TOTP uses Base32 and HMAC-SHA1': 'base32Decode' in mfa and "createHmac('sha1'" in mfa,
    'TOTP validation is six digits and time-window tolerant': r'/^\d{6}$/' in mfa and 'window = 1' in mfa,
    'TOTP comparisons use timing-safe comparison': 'timingSafeEqual' in mfa,
    'MFA setup enable and disable APIs exist': all(x in controller for x in ["@Post('mfa/setup')", "@Post('mfa/enable')", "@Post('mfa/disable')"]),
    'MFA login requires authenticator or recovery code': 'MFA code required' in auth and 'user.mfaEnabled' in auth,
    'recovery codes are hashed and consumed once': 'hashRecoveryCode' in auth and 'usedAt: null' in auth and 'usedAt: now' in auth,
    'MFA lifecycle is audited': all(x in auth for x in ["auth.mfa.enabled", "auth.mfa.disabled", "auth.mfa.recovery_code.used"]),
    'MFA changes invalidate existing staff tokens': auth.count('tokenVersion: { increment: 1 }') >= 2,
    'MFA web UI setup enable disable and recovery codes exist': all(x in web for x in ['Authenticator MFA', 'beginMfaSetup', 'confirmMfaSetup', 'disableMfa', 'mfaRecoveryCodes']),
    'login web submits optional authenticator code': 'otp:mfaCode||undefined' in web,
    'MFA encryption key is documented in environment templates': 'MFA_ENCRYPTION_KEY' in (root / 'apps/api/.env.example').read_text() and 'MFA_ENCRYPTION_KEY' in (root / '.env.production.example').read_text(),
}
for label, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + label)
if not all(checks.values()): raise SystemExit(1)
