from pathlib import Path

root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
migration = (root / 'apps/api/prisma/migrations/20261208200000_general_in_app_notifications/migration.sql').read_text()
service = (root / 'apps/api/src/modules/portal/portal.service.ts').read_text()
controller = (root / 'apps/api/src/modules/portal/portal.controller.ts').read_text()
mobile = (root / 'apps/mobile/lib/src/edumaster_app.dart').read_text()
checks = {
    'notification invoice reference is optional for non-fee events': 'invoiceId String? @db.Uuid' in schema and 'DROP NOT NULL' in migration and 'ON DELETE SET NULL' in migration,
    'student homework submissions notify assigned teacher': 'homework_submission:' in service and 'New homework submission' in service and "role: 'TEACHER', teacherId: homework.teacherId" in service,
    'teacher grading notifies student and linked parents': 'homework_graded:' in service and 'homework_graded' in service and 'guardianId: { in: links.map' in service,
    'teacher can read notifications and mark them read': controller.count("user.role !== 'student' && user.role !== 'parent'") == 0 and "['student','parent','teacher'].includes(user.role)" in controller,
    'Teacher app loads and renders notification center': "widget.role == 'STUDENT' || widget.role == 'PARENT' || widget.role == 'TEACHER'" in mobile and '_notificationsContent()' in mobile,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
