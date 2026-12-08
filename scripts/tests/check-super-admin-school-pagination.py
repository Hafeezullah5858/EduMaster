from pathlib import Path
root = Path(__file__).resolve().parents[2]
service = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
controller = (root / 'apps/api/src/modules/super-admin/super-admin.controller.ts').read_text()
checks = {
    'separate paginated endpoint': "@Get('schools/manage')" in controller,
    'super admin guard retained': 'this.assertSuperAdmin(user.role)' in controller,
    'page validation': 'page must be a positive whole number' in service,
    'page size cap': 'pageSize must be a whole number from 1 to 100' in service,
    'status allowlist': "['TRIAL', 'ACTIVE', 'SUSPENDED', 'CANCELLED']" in service,
    'search bounded': "options.search?.trim().slice(0, 120)" in service,
    'name search': "{ name: { contains: search, mode: 'insensitive' } }" in service,
    'slug search': "{ slug: { contains: search, mode: 'insensitive' } }" in service,
    'email search': "{ email: { contains: search, mode: 'insensitive' } }" in service,
    'phone search': "{ phone: { contains: search, mode: 'insensitive' } }" in service,
    'bounded result size': 'take: pageSize' in service,
    'stable ordering': "orderBy: [{ createdAt: 'desc' }, { id: 'asc' }]" in service,
    'consistent count and rows transaction': 'this.prisma.$transaction([' in service,
    'pagination metadata': 'totalPages: Math.ceil(total / pageSize)' in service,
    'school status filter': "{ status: options.status as any }" in service,
    'web registry exposes search and status filters': 'Search schools' in (root / 'apps/web/app/page.tsx').read_text() and 'registryStatus' in (root / 'apps/web/app/page.tsx').read_text(),
    'web registry exposes server pagination': 'loadSchoolRegistry(token,registryPage-1)' in (root / 'apps/web/app/page.tsx').read_text() and 'loadSchoolRegistry(token,registryPage+1)' in (root / 'apps/web/app/page.tsx').read_text(),
    'existing UI endpoint compatibility': "@Get('schools')" in controller,
}
failed = [name for name, ok in checks.items() if not ok]
for name, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + name)
print(f'{len(checks)-len(failed)}/{len(checks)} checks passed')
if failed: raise SystemExit(1)
