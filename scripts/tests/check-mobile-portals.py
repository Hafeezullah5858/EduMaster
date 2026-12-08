from pathlib import Path

root = Path(__file__).resolve().parents[2]
mobile = root / 'apps/mobile'
app = (mobile / 'lib/src/edumaster_app.dart').read_text()
pubspec = (mobile / 'pubspec.yaml').read_text()
auth_service = (root / 'apps/api/src/modules/auth/auth.service.ts').read_text()
checks = {
    'Flutter mobile package declares secure storage': 'flutter_secure_storage:' in pubspec,
    'Flutter mobile package declares HTTP client': 'http:' in pubspec,
    'portal login uses the established API endpoint': '/auth/portal/login' in app,
    'school slug is included in portal login': "'schoolSlug': school.trim()" in app,
    'individual role and identifier are sent': "'role': role" in app and "'identifier': identifier.trim()" in app,
    'access token is stored using secure storage': "_storage.write(key: 'accessToken'" in app,
    'student overview and learning APIs are wired': '/portal/student/overview' in app and '/portal/student/learning' in app,
    'teacher workspace and profile APIs are wired': '/portal/teacher/workspace' in app and '/portal/teacher/profile' in app,
    'teacher homework publishing API is wired': "post('/portal/teacher/homework'" in app,
    'parent children API is wired': '/portal/parent/children' in app,
    'parent login supports registered phone number as identifier': 'phone: identifier' in auth_service and 'guardianCode: identifier' in auth_service,
    'ambiguous shared parent phone is rejected safely': 'belongs to multiple parents' in auth_service,
    'portal code issuance no longer references missing DTO displayName': 'dto.displayName' not in auth_service,
    'English and Urdu direction support exists': "TextDirection.rtl" in app and "Locale('ur')" in app,
    'teacher, student and parent entry points exist': all((mobile / f'lib/main_{role}.dart').exists() for role in ['teacher', 'student', 'parent']),
    'portal sessions carry account token version': 'tokenVersion: account.tokenVersion' in auth_service and 'claims.tokenVersion !== account.tokenVersion' in (root / 'apps/api/src/modules/auth/portal-auth.guard.ts').read_text(),
    'portal code reissue and revoke invalidate prior sessions': 'tokenVersion: { increment: 1 }' in auth_service and (root / 'apps/api/prisma/migrations/20261207140000_portal_token_version/migration.sql').exists(),
}
failed = 0
for name, passed in checks.items():
    print(f"{'PASS' if passed else 'FAIL'} - {name}")
    failed += not passed
print(f'{len(checks)-failed}/{len(checks)} mobile integration static checks passed')
raise SystemExit(1 if failed else 0)
