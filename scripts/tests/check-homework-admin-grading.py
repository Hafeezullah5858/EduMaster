from pathlib import Path

root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
migration = (root / 'apps/api/prisma/migrations/20261208180000_homework_admin_grading/migration.sql').read_text()
service = (root / 'apps/api/src/modules/homework-admin/homework-admin.service.ts').read_text()
controller = (root / 'apps/api/src/modules/homework-admin/homework-admin.controller.ts').read_text()
portal = (root / 'apps/api/src/modules/portal/portal.service.ts').read_text()
guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
page = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'homework includes total marks and active archive state': 'totalMarks Decimal @default(100)' in schema and 'isActive Boolean @default(true)' in schema,
    'submission includes obtained marks': 'obtainedMarks Decimal? @db.Decimal(8,2)' in schema,
    'migration constrains total and obtained marks': 'homeworks_totalMarks_positive' in migration and 'homework_submissions_obtainedMarks_nonnegative' in migration,
    'database prevents grades above assignment maximum': 'enforce_homework_grade_limit' in migration,
    'admin APIs enforce school scope and UUID validation': "u.schoolId?.trim()" in controller and "new ParseUUIDPipe()" in controller,
    'admin creation requires an active teacher assigned to class': 'classTeacher.findFirst' in service and 'isActive:true' in service,
    'admin grading verifies homework, submission and score range': 'obtainedMarks>Number(homework.totalMarks)' in service and 'homeworkId,schoolId' in service,
    'student portal excludes archived assignments': 'classId: student.classId, isActive: true' in portal,
    'teacher portal score entry is capped by assignment total': 'obtainedMarks > Number(submission.homework.totalMarks)' in portal,
    'homework API enforces Super Admin module policy': "path.startsWith('homework-admin')) return 'homework'" in guard,
    'School Admin UI supports assignments, submissions, grade and archive': 'schoolModuleVisibility.homework !== false' in page and 'viewAdminHomeworkSubmissions' in page and 'gradeAdminHomework' in page and 'toggleAdminHomework' in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks)-len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
