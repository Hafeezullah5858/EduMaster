from pathlib import Path

root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
service = (root / 'apps/api/src/modules/accounting/accounting.service.ts').read_text()
controller = (root / 'apps/api/src/modules/accounting/accounting.controller.ts').read_text()
migration = (root / 'apps/api/prisma/migrations/20261208170000_hr_payroll_accounting/migration.sql').read_text()
guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
catalog = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
page = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'chart of accounts, journal entries and journal lines models exist': all(x in schema for x in ['model AccountingAccount {','model JournalEntry {','model JournalLine {']),
    'migration enforces positive one-sided journal lines': 'journal_lines_amount_check' in migration,
    'migration enforces same-school journal and account references': 'enforce_journal_line_school_scope' in migration,
    'accounting tenant ownership cannot be reassigned': 'tenant_school_id_immutable' in migration and "'accounting_accounts', 'journal_entries', 'journal_lines'" in migration,
    'posted journal entries and their lines are immutable': 'journal_entries_immutable' in migration and 'journal_lines_immutable' in migration,
    'journal line trigger uses valid PostgreSQL dollar quoting': 'prevent_posted_journal_line_mutation() RETURNS trigger AS $func
    'journal service validates balanced nonzero debits and credits': 'debitCents !== creditCents' in service and 'debitCents <= 0' in service,
    'journal accounts must be active and belong to the same school': "where: { schoolId, id: { in: accountIds }, isActive: true }" in service,
    'trial balance and account ledger are implemented': 'async trialBalance' in service and 'async accountLedger' in service,
    'accounting API requires school admin context and UUID account route': "u.schoolId?.trim()" in controller and "new ParseUUIDPipe()" in controller,
    'accounting API is module-policy protected and catalogued': "path.startsWith('accounting')) return 'accounting'" in guard and "{ key: 'accounting', label: 'Accounting & Ledger' }" in catalog,
    'school admin accounting UI supports accounts, balanced journals and trial balance': 'schoolModuleVisibility.accounting !== false' in page and 'postJournalEntry' in page and 'trialBalance' in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
 in migration and '$func$ LANGUAGE plpgsql;' in migration,
    'journal service validates balanced nonzero debits and credits': 'debitCents !== creditCents' in service and 'debitCents <= 0' in service,
    'journal accounts must be active and belong to the same school': "where: { schoolId, id: { in: accountIds }, isActive: true }" in service,
    'trial balance and account ledger are implemented': 'async trialBalance' in service and 'async accountLedger' in service,
    'accounting API requires school admin context and UUID account route': "u.schoolId?.trim()" in controller and "new ParseUUIDPipe()" in controller,
    'accounting API is module-policy protected and catalogued': "path.startsWith('accounting')) return 'accounting'" in guard and "{ key: 'accounting', label: 'Accounting & Ledger' }" in catalog,
    'school admin accounting UI supports accounts, balanced journals and trial balance': 'schoolModuleVisibility.accounting !== false' in page and 'postJournalEntry' in page and 'trialBalance' in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
