from pathlib import Path

root = Path(__file__).resolve().parents[2]
dto = (root / 'apps/api/src/modules/admissions/admissions.dto.ts').read_text()
service = (root / 'apps/api/src/modules/admissions/admissions.service.ts').read_text()
guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
catalog = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()

checks = {
    'admission date of birth uses strict ISO date validation': '@IsDateString({ strict: true }) dateOfBirth?: string;' in dto,
    'date validator is imported': 'IsDateString' in dto.splitlines()[0],
    'service rejects future dates': 'dateOfBirth.getTime() > Date.now()' in service,
    'requested class is verified within the current school': "where: { id: dto.requestedClassId, schoolId }" in service,
    'approval uses serializable transaction': "isolationLevel: 'Serializable'" in service,
    'approval creates a school-scoped guardian profile': "tx.guardian.create({ data:" in service and 'guardianCode: `ADM-${application.id}`' in service,
    'admissions API and UI module are controlled by Super Admin': "path.startsWith('admissions')) return 'admissions'" in guard and "{ key: 'admissions', label: 'Admissions' }" in catalog,
    'approved student is linked to primary guardian atomically': "tx.studentGuardian.create({ data: { studentId: student.id, guardianId: guardian.id, relationship: 'Parent/Guardian', isPrimary: true } })" in service,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
