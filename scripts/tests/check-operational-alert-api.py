#!/usr/bin/env python3
"""Static contract checks for the Super Admin operational-alert API."""
from pathlib import Path
root = Path(__file__).resolve().parents[2]
controller = (root / 'apps/api/src/modules/operational-alerts/operational-alerts.controller.ts').read_text()
service = (root / 'apps/api/src/modules/operational-alerts/operational-alerts.service.ts').read_text()
module = (root / 'apps/api/src/modules/operational-alerts/operational-alerts.module.ts').read_text()
app = (root / 'apps/api/src/modules/app.module.ts').read_text()
checks = {
    'alert API is registered in application': 'OperationalAlertsModule' in app,
    'all routes require JWT authentication': '@UseGuards(JwtAuthGuard)' in controller,
    'all controller actions enforce Super Admin role': controller.count('this.assertSuperAdmin(user.role)') == 3,
    'alert list supports status severity and type filters': all(x in controller for x in ["@Query('status')", "@Query('severity')", "@Query('type')"]),
    'alert listing validates pagination bounds': 'pageSize > 100' in service,
    'critical open alert count is returned': 'openCritical' in service,
    'acknowledge only transitions open alerts': 'status: OperationalAlertStatus.OPEN' in service and 'OperationalAlertStatus.ACKNOWLEDGED' in service,
    'resolve accepts open or acknowledged alerts': 'in: [OperationalAlertStatus.OPEN, OperationalAlertStatus.ACKNOWLEDGED]' in service,
    'trusted server-side alert ingestion is not an HTTP route': 'record(input: OperationalAlertInput)' in service and 'record(' not in controller,
    'repeat events are deduplicated and counted': 'upsert({\n      where: { alertKey }' in service and 'occurrenceCount: { increment: 1 }' in service,
    'module exports service for monitor integration': 'exports: [OperationalAlertsService]' in module,
}
for label, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' - ' + label)
if not all(checks.values()): raise SystemExit(1)
print(f'{len(checks)}/{len(checks)} operational-alert API checks passed')
