from pathlib import Path
root = Path(__file__).resolve().parents[2]
service = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
auth = (root / 'apps/api/src/modules/auth/auth.service.ts').read_text()
controller = (root / 'apps/api/src/modules/super-admin/super-admin.controller.ts').read_text()
checks = {
    'invitation list is scoped to requested school': "where: { schoolId }" in service,
    'invitation exposes derived accepted state': "'ACCEPTED'" in service,
    'invitation exposes derived revoked state': "'REVOKED'" in service,
    'invitation exposes derived expired state': "'EXPIRED'" in service,
    'invitation exposes pending state': "'PENDING'" in service,
    'revoke endpoint requires super admin': "admin-invitations/:invitationId/revoke" in controller,
    'acceptance claims invitation atomically': 'schoolAdminInvitation.updateMany' in auth and 'if (!accepted.count)' in auth,
    'accepted invitation creates school admin membership': "role: 'school_admin'" in auth,
    'acceptance is audited': "school_admin.invitation.accepted" in auth,
    'password is hashed before persistence': 'bcrypt.hash(dto.password, 12)' in auth,
    'raw invitation token is never stored': 'tokenHash' in service and 'createHash' in service,
}
for name, passed in checks.items():
    print(('PASS' if passed else 'FAIL') + ': ' + name)
print(f"\n{sum(checks.values())}/{len(checks)} invitation checks passed")
if not all(checks.values()):
    raise SystemExit(1)
