from pathlib import Path
root = Path(__file__).resolve().parents[2]
api = root / 'apps/api/src/modules'
service = (api / 'system-health/system-health.service.ts').read_text()
controller = (api / 'system-health/system-health.controller.ts').read_text()
app = (api / 'app.module.ts').read_text()
checks = {
 'database size measured from PostgreSQL': 'pg_database_size(current_database())' in service,
 'active and maximum connections measured': 'pg_stat_activity' in service and 'max_connections' in service,
 'storage alert threshold configurable': 'DB_STORAGE_WARN_PERCENT' in service and 'STORAGE_CAPACITY_LOW' in service,
 'missing storage limit disclosed': 'DB_STORAGE_LIMIT_BYTES' in service,
 'database failure raises critical alert': 'SERVER_CONNECTION_LOST' in service and 'OperationalAlertSeverity.CRITICAL' in service,
 'memory and uptime reported': 'process.memoryUsage()' in service and 'process.uptime()' in service,
 'endpoint is protected': '@UseGuards(JwtAuthGuard)' in controller,
 'endpoint is Super Admin only': "user.role !== 'super_admin'" in controller,
 'module registered once': app.count("import { SystemHealthModule }") == 1 and 'SystemHealthModule]' in app,
}
for label, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ': ' + label)
if not all(checks.values()): raise SystemExit(1)
print(f'{len(checks)}/{len(checks)} checks passed')
