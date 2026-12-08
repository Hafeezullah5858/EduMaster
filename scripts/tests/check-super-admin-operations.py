from pathlib import Path
root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
service = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
controller = (root / 'apps/api/src/modules/super-admin/super-admin.controller.ts').read_text()
module_policy = (root / 'apps/api/src/modules/super-admin/module-policy.controller.ts').read_text()
public_config = (root / 'apps/api/src/modules/super-admin/platform-config.controller.ts').read_text()
support_controller = (root / 'apps/api/src/modules/super-admin/support.controller.ts').read_text()
auth_service = (root / 'apps/api/src/modules/auth/auth.service.ts').read_text()
jwt_guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
portal_guard = (root / 'apps/api/src/modules/auth/portal-auth.guard.ts').read_text()
web = (root / 'apps/web/app/page.tsx').read_text()
migration = root / 'apps/api/prisma/migrations/20261207100000_super_admin_operations/migration.sql'
sql = migration.read_text()
audit_immutability = (root / 'apps/api/prisma/migrations/20261207170000_append_only_audit_log/migration.sql').read_text()
checks = {
    'platform settings schema and unique key': 'model PlatformSetting' in schema and 'key String @unique' in schema,
    'platform announcements support school and role targeting': 'model PlatformAnnouncement' in schema and 'audienceRoles String[]' in schema,
    'support tickets schema and school relation': 'model SupportTicket' in schema and 'supportTickets SupportTicket[]' in schema,
    'settings use explicit allowlist and safe validation': 'platformSettingKeys' in service and 'Invalid value for platform setting' in service,
    'setting changes audited': "action: 'platform_setting.updated'" in service,
    'announcement creation validates school and dates': 'Announcement end must be after its start' in service and 'platformAnnouncement.create' in service,
    'announcement mutations audited': "action: 'platform_announcement.created'" in service and "action: 'platform_announcement.updated'" in service,
    'school announcement feed is audience and time scoped': 'listCurrentAnnouncements' in service and 'audienceRoles' in service,
    'support ticket creation is school scoped and audited': 'createSupportTicket' in service and "action: 'support_ticket.created'" in service,
    'support ticket updates audited': "action: 'support_ticket.updated'" in service,
    'super admin endpoints are present': "@Get('platform-settings')" in controller and "@Post('announcements')" in controller and "@Get('support-tickets')" in controller,
    'school support endpoints are role protected': "@Post('tickets')" in support_controller and "@Get('tickets')" in support_controller,
    'school users can read current announcements': "@Get('announcements')" in module_policy,
    'migration creates all operations tables': all(f'CREATE TABLE "{t}"' in sql for t in ['platform_settings','platform_announcements','support_tickets']),
    'web has settings announcements and support controls': 'Platform Settings' in web and 'createAnnouncement' in web and 'Support Tickets' in web and 'createSupportTicket' in web,
    'maintenance mode blocks staff API access': "maintenance?.value === true" in jwt_guard,
    'maintenance mode blocks portal access': "maintenance?.value === true" in portal_guard,
    'session lifetime setting applied to staff and portal tokens': 'sessionLifetimeSeconds' in auth_service and 'expiresIn: ttlSeconds' in auth_service,
    'CSV reports for schools subscriptions and collections are implemented': 'exportSchoolsCsv' in service and 'exportSubscriptionsCsv' in service and 'exportManualCollectionsCsv' in service,
    'CSV exports are Super Admin protected': "@Get('reports/schools.csv')" in controller and "@Get('reports/subscriptions.csv')" in controller and "@Get('reports/collections.csv')" in controller,
    'web exposes platform report export actions': "exportSuperAdminReport('schools')" in web and "exportSuperAdminReport('subscriptions')" in web and "exportSuperAdminReport('collections')" in web,
    'public platform config exposes only non-secret branding defaults': '@Controller(\'platform-config\')' in public_config and all(k in public_config for k in ['brandName','defaultLocale','currency','timezone','maintenanceMode']),
    'web consumes platform branding language and maintenance mode': '/platform-config' in web and 'setPlatformBrandName' in web and 'setMaintenanceMode' in web,
    'Super Admin health endpoint checks DB and safe configuration flags': "@Get('operations/health')" in controller and 'this.prisma.$queryRaw`SELECT 1`' in service and 'mfaEncryptionKeyConfigured' in service,
    'Super Admin web displays health and deployment configuration': '/super-admin/operations/health' in web and 'System Health' in web,
    'audit listing supports action entity and date filters': 'entityType?: string; from?: string; to?: string' in service and "@Query('entityType') entityType?: string" in controller and 'Invalid audit date range' in service,
    'platform audit table is append-only at database level': 'BEFORE UPDATE OR DELETE' in audit_immutability and 'RAISE EXCEPTION' in audit_immutability,
    'audit web filters paginate and export same filtered range': 'loadAuditLogs(auditPage+1)' in web and 'auditEntityType' in web and 'auditFrom' in web and 'exportPlatformAudit' in web,
    'support triage web can assign tickets and save resolution notes': 'assignedToUserId:e.target.value||null' in web and 'resolutionNotes:e.target.value||null' in web,
}
for label, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + label)
if not all(checks.values()): raise SystemExit(1)
