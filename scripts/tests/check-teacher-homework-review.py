from pathlib import Path
root = Path(__file__).resolve().parents[2]
mobile = (root / 'apps/mobile/lib/src/edumaster_app.dart').read_text()
controller = (root / 'apps/api/src/modules/portal/portal.controller.ts').read_text()
service = (root / 'apps/api/src/modules/portal/portal.service.ts').read_text()
checks = {
    'teacher homework list includes review action': '_teacherHomeworkCard' in mobile and '_reviewHomework(homework)' in mobile,
    'review UI calls teacher-scoped submissions API': "'/portal/teacher/homework/${homework['id']}/submissions'" in mobile,
    'review UI shows student identity and response': "student['admissionNo']" in mobile and "item['responseText']" in mobile,
    'feedback editor validates non-empty content': "feedback.text.trim().isNotEmpty" in mobile,
    'feedback UI calls feedback API': "'/portal/teacher/homework/feedback'" in mobile,
    'backend route requires teacher role': "@Get('teacher/homework/:homeworkId/submissions')" in controller and "user.role !== 'teacher'" in controller,
    'backend feedback checks teacher ownership': 'homework: { teacherId: teacher.id }' in service and 'teacherFeedback: content' in service,
}
for label, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + label)
print(f'{sum(checks.values())}/{len(checks)} checks passed')
raise SystemExit(0 if all(checks.values()) else 1)
