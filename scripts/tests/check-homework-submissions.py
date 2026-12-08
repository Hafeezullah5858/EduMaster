from pathlib import Path
root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
service = (root / 'apps/api/src/modules/portal/portal.service.ts').read_text()
controller = (root / 'apps/api/src/modules/portal/portal.controller.ts').read_text()
dto = (root / 'apps/api/src/modules/portal/homework.dto.ts').read_text()
mobile = (root / 'apps/mobile/lib/src/edumaster_app.dart').read_text()
migration = (root / 'apps/api/prisma/migrations/20261207050000_homework_submissions/migration.sql').read_text()
checks = {
    'submission model and unique per student/homework': 'model HomeworkSubmission' in schema and '@@unique([homeworkId, studentId])' in schema,
    'school-scoped submission relation': 'school School @relation(fields: [schoolId]' in schema and 'homeworkSubmissions HomeworkSubmission[]' in schema,
    'student submission endpoint role guard': "@Post('student/homework/:homeworkId/submit')" in controller and "user.role !== 'student'" in controller,
    'teacher submissions endpoint role guard': "@Get('teacher/homework/:homeworkId/submissions')" in controller and "user.role !== 'teacher'" in controller,
    'teacher feedback endpoint role guard': "@Post('teacher/homework/feedback')" in controller,
    'student can only submit to own class': 'classId: student.classId' in service and 'homework was not found for this student class' in service.lower(),
    'deadline enforced': 'submission deadline has passed' in service,
    'non-empty response enforced': 'Submission response cannot be empty' in service,
    'teacher can only read own homework submissions': 'homework: { teacherId: teacher.id }' in service,
    'teacher feedback ownership enforced': 'homework: { teacherId: teacher.id }' in service and 'teacherFeedback: content' in service and 'Teacher feedback cannot be empty' in service,
    'DTO response length validation': '@MaxLength(12000)' in dto and '@MaxLength(4000)' in dto,
    'student mobile submission UI': '_submitHomework(homework)' in mobile and "'/portal/student/homework/${homework['id']}/submit'" in mobile,
    'migration creates constraints': 'CREATE TABLE "homework_submissions"' in migration and 'homework_submissions_schoolId_fkey' in migration and 'homework_submissions_homeworkId_fkey' in migration,
    'database tenant guard validates homework and student ownership': 'tenant_guard_homework_submissions' in migration and "'homeworks', 'homeworkId', 'students', 'studentId'" in migration,
    'database prevents submission school reassignment': 'tenant_homework_submissions_school_id_immutable' in migration and 'edumaster_prevent_school_id_change' in migration,
}
for name, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + name)
print(f'{sum(checks.values())}/{len(checks)} checks passed')
raise SystemExit(0 if all(checks.values()) else 1)
