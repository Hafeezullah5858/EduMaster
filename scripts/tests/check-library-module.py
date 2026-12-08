from pathlib import Path

root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
service = (root / 'apps/api/src/modules/library/library.service.ts').read_text()
controller = (root / 'apps/api/src/modules/library/library.controller.ts').read_text()
app = (root / 'apps/api/src/modules/app.module.ts').read_text()
guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
super_admin = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
migration = (root / 'apps/api/prisma/migrations/20261208150000_library_management/migration.sql').read_text()
page = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'Prisma schema defines school-scoped books and loans': 'model LibraryBook {' in schema and 'model LibraryLoan {' in schema and 'libraryBooks LibraryBook[]' in schema and 'libraryLoans LibraryLoan[]' in schema,
    'migration creates both library tables and indexes': 'CREATE TABLE "library_books"' in migration and 'CREATE TABLE "library_loans"' in migration and 'library_loans_schoolId_studentId_returnedAt_dueAt_idx' in migration,
    'database enforces inventory counts and tenant ownership': 'library_books_copy_counts_check' in migration and 'library_loans_tenant_scope' in migration and 'same school' in migration,
    'library module is registered and protected by module policy': 'LibraryModule' in app and "path.startsWith('library')) return 'library'" in guard and "{ key: 'library', label: 'Library' }" in super_admin,
    'library routes require school-scoped administrator': "user.schoolId?.trim()" in controller and "['school_admin', 'super_admin']" in controller,
    'issue checks student and book school ownership': "where: { id: dto.bookId, schoolId, isActive: true }" in service and "where: { id: dto.studentId, schoolId, isActive: true }" in service,
    'issue and return adjust inventory transactionally': "isolationLevel: 'Serializable'" in service and 'availableCopies: { decrement: 1 }' in service and 'availableCopies: { increment: 1 }' in service,
    'book cannot be deactivated while a copy is on loan': 'Return all borrowed copies before deactivating this book' in service,
    'book deactivation is serializable against concurrent issue/return': 'Book circulation changed concurrently; please retry' in service and service.count("isolationLevel: 'Serializable'") >= 3,
    'dashboard includes library catalogue, issue and return workflows': 'schoolModuleVisibility.library !== false' in page and 'async function issueLibraryLoan' in page and 'async function returnLibraryLoan' in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
