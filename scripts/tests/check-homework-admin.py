from pathlib import Path

root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
service = (root / 'apps/api/src/modules/homework-admin/homework-admin.service.ts').read_text()
controller = (root / 'apps/api/src/modules/homework-admin/homework-admin.controller.ts').read_text()
portal = (root / 'apps/api/src/modules/portal/portal.service.ts').read_text()
portal_dto = (root / 'apps/api/src/modules/portal/homework.dto.ts').read_text()
guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
app = (root / 'apps/api/src/modules/app.module.ts').read_text()
migration = (root / 'apps/api/prisma/migrations/20261208180000_homework_admin_grading/migration.sql').read_text()
page = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'homework supports archive state and maximum marks': 'totalMarks Decimal @default(100)' in schema and 'isActive Boolean @default(true)' in schema,
    'submissions store numeric marks': 'obtainedMarks Decimal? @db.Decimal(8,2)' in schema,
    'migration constrains scores and prevents lowering max below awarded marks': 'homework_submission_grade_limit' in migration and 'homework_total_marks_guard' in migration,
    'admin homework create verifies same-school class and assigned active teacher': 'where:{id:dto.classId,schoolId}' in service and 'where:{id:dto.teacherId,schoolId,isActive:true}' in service and 'classTeacher.findFirst' in service,
    'admin homework grading checks max marks and school scope': 'dto.obtainedMarks>Number(homework.totalMarks)' in service and 'homeworkId,schoolId' in service,
    'homework routes require school administrator and UUID IDs': "['school_admin','super_admin']" in controller and 'new ParseUUIDPipe()' in controller,
    'module is registered and protected by existing homework policy': 'HomeworkAdminModule' in app and "path.startsWith('homework-admin')) return 'homework'" in guard,
    'student portal excludes archived homework and teacher marks are validated': 'isActive: true' in portal and 'obtainedMarks?: number' in portal_dto and 'homework total marks' in portal,
    'resubmission clears previous grade and feedback': 'obtainedMarks: null, gradedAt: null' in portal,
    'School Admin UI creates assignments and reviews/grads submissions': 'schoolModuleVisibility.homework !== false' in page and 'createAdminHomework' in page and 'gradeAdminHomework' in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
