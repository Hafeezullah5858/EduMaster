from pathlib import Path
root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
service = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
controller = (root / 'apps/api/src/modules/super-admin/super-admin.controller.ts').read_text()
migration = (root / 'apps/api/prisma/migrations/20261207070000_platform_audit_logs/migration.sql').read_text()
checks = {
    'audit model exists': 'model PlatformAuditLog {' in schema,
    'audit table mapping exists': '@@map("platform_audit_logs")' in schema,
    'audit created-at index exists': '@@index([createdAt, id])' in schema,
    'additive SQL migration exists': 'CREATE TABLE "platform_audit_logs"' in migration,
    'actor index exists': 'platform_audit_logs_actorUserId_createdAt_idx' in migration,
    'Super Admin-only audit endpoint exists': "@Get('audit-logs')" in controller and "this.assertSuperAdmin(user.role)" in controller,
    'audit pagination bounded': 'pageSize must be a whole number from 1 to 100' in service,
    'audit list stable order': "orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]" in service,
    'school status mutation transaction': "action: 'school.status.updated'" in service and 'return this.prisma.$transaction(async (tx)' in service,
    'subscription assignment audited': "action: 'subscription.assigned'" in service,
    'subscription audit shares transaction': 'tx.platformAuditLog.create' in service,
    'actor identity recorded': 'actorUserId' in service,
    'school creation audited': "action: 'school.created'" in service,
    'admin invitation create and revoke audited': "action: 'school_admin.invitation.created'" in service and "action: 'school_admin.invitation.revoked'" in service,
    'subscription plan create and update audited': "action: 'subscription_plan.created'" in service and "action: 'subscription_plan.updated'" in service,
    'expiry reconciliation audited': "action: 'subscription.expiry.synced'" in service,
}
failed = [name for name, ok in checks.items() if not ok]
for name, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + name)
print(f'{len(checks)-len(failed)}/{len(checks)} checks passed')
if failed: raise SystemExit(1)
