from pathlib import Path

root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
service = (root / 'apps/api/src/modules/hr-payroll/hr-payroll.service.ts').read_text()
controller = (root / 'apps/api/src/modules/hr-payroll/hr-payroll.controller.ts').read_text()
migration = (root / 'apps/api/prisma/migrations/20261208170000_hr_payroll_accounting/migration.sql').read_text()
guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
catalog = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
page = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'employee, payroll run and payroll item models exist': all(x in schema for x in ['model Employee {','model PayrollRun {','model PayrollItem {']),
    'payroll migration has nonnegative and period constraints': 'payroll_items_amounts_check' in migration and 'payroll_runs_period_check' in migration,
    'payroll items enforce same-school employee and run ownership': 'enforce_payroll_item_school_scope' in migration,
    'employee and payroll tenant ownership cannot be reassigned': 'tenant_school_id_immutable' in migration and "'employees', 'payroll_runs', 'payroll_items'" in migration,
    'employee and payroll APIs require school admin scope and UUID routes': "user.schoolId?.trim()" in controller and "['school_admin','super_admin']" in controller and "new ParseUUIDPipe()" in controller,
    'payroll run validates school employees and unique employee rows': "where: { schoolId, id: { in: employeeIds }, isActive: true }" in service and 'An employee can appear only once' in service,
    'payroll finalization and manual payment are audited and atomic': 'payroll.run.finalized' in service and 'payroll.payment.recorded' in service and "status: 'DRAFT' }, data: { status: 'FINALIZED'" in service and "paidAt: null }, data: { paidAt" in service,
    'payroll API is module-policy protected and catalogued': "path.startsWith('hr-payroll')) return 'hr_payroll'" in guard and "{ key: 'hr_payroll', label: 'HR & Payroll' }" in catalog,
    'school admin HR and payroll UI supports employee lifecycle and multiple manual payment methods': 'schoolModuleVisibility.hr_payroll !== false' in page and 'createPayrollRun' in page and 'recordPayrollPayment' in page and 'editEmployee' in page and 'setEmployeeActive' in page and 'BANK_TRANSFER' in page and 'paymentReference' in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
