#!/usr/bin/env python3
"""Static regression checks for school-scoped admission intake and approval."""
from pathlib import Path
root = Path(__file__).resolve().parents[2]
controller = (root / 'apps/api/src/modules/admissions/admissions.controller.ts').read_text()
service = (root / 'apps/api/src/modules/admissions/admissions.service.ts').read_text()
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
module = (root / 'apps/api/src/modules/app.module.ts').read_text()
migration = (root / 'apps/api/prisma/migrations/20261207180000_admission_applications/migration.sql').read_text()
checks = {
    'admissions controller requires JWT': '@UseGuards(JwtAuthGuard)' in controller,
    'only school administrators can manage admissions': "['school_admin', 'super_admin']" in controller,
    'all admission routes require school context': controller.count('this.assertSchool(u.schoolId)') == 5 and '@Patch(\':id\')' in controller and 'Only pending applications can be edited' in service,
    'admission list is school scoped': "where: { schoolId, ...(normalized" in service,
    'requested class is checked within school': "id: dto.requestedClassId, schoolId" in service,
    'approval validates assigned class within school': "id: classId, schoolId" in service,
    'approval creates student and updates application transactionally': 'this.prisma.$transaction' in service and "status: 'APPROVED'" in service,
    'approval uses serializable isolation': "isolationLevel: 'Serializable'" in service,
    'approval prevents duplicate review': "status: 'PENDING'" in service and 'updated.count !== 1' in service,
    'rejection is pending-only and school-scoped': "where: { id, schoolId, status: 'PENDING' }" in service,
    'admission model is school related': 'model AdmissionApplication {' in schema and 'admissionApplications AdmissionApplication[]' in schema,
    'admissions module registered': 'AdmissionsModule' in module,
    'database migration creates status and tenant index': 'AdmissionApplicationStatus' in migration and 'schoolId_status_createdAt_idx' in migration,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ' - ' + label)
if not all(checks.values()):
    raise SystemExit(1)
print(f'{len(checks)} admission workflow checks passed')
