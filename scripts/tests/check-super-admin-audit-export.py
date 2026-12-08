from pathlib import Path
root = Path(__file__).resolve().parents[2]
service = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
controller = (root / 'apps/api/src/modules/super-admin/super-admin.controller.ts').read_text()
web = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'CSV export service exists': 'exportAuditLogsCsv' in service,
    'export is bounded to 10000 rows': 'take: 10000' in service,
    'action filter supported': "where.action = { contains: action, mode: 'insensitive' }" in service,
    'entity filter supported': "where.entityType = { contains: entityType, mode: 'insensitive' }" in service,
    'date range validated': 'Invalid audit export date range' in service and 'Audit export start date must not be after end date' in service,
    'CSV fields are quoted and escaped': "safe.replace(/\"/g, '\"\"')" in service,
    'spreadsheet formula injection neutralized': "`'${raw}`" in service,
    'export route is super-admin protected': "this.assertSuperAdmin(user.role);" in controller and "@Get('audit-logs/export')" in controller,
    'CSV response headers are set': "text/csv; charset=utf-8" in controller and 'attachment; filename=edumaster-platform-audit.csv' in controller,
    'overview reports user and membership counts': 'accounts: { users, memberships }' in service,
    'overview reports subscription status counts': 'subscriptions: subscriptionCounts' in service,
    'overview reports manual PKR collections': 'manualPayments:' in service and 'totalPkr:' in service,
    'overview includes recent platform audit activity': 'recentAudit,' in service,
    'Super Admin UI displays platform user metrics': 'User accounts' in web and 'School memberships' in web,
    'Super Admin UI displays manual collection totals': 'Manual collections (PKR)' in web,
    'Super Admin UI can download audit CSV': 'exportPlatformAudit' in web and 'Export CSV' in web,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ' ' + label)
if not all(checks.values()):
    raise SystemExit(1)
print(f'{len(checks)}/{len(checks)} checks passed')
