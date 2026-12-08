from pathlib import Path

root = Path(__file__).resolve().parents[2]
controller = (root / 'apps/api/src/modules/academic-admin/academic-admin.controller.ts').read_text()
routes = {
    'create subject': 'createSubject',
    'assign teacher': 'assignTeacher',
    'create timetable': 'createTimetable',
    'create exam': 'createExam',
    'save exam result': 'saveResult',
}
checks = {}
for label, method in routes.items():
    start = controller.find(f'{method}(')
    if start < 0:
        checks[f'{label} route exists'] = False
        continue
    end = controller.find('\n  @', start)
    if end < 0:
        end = len(controller)
    route = controller[start:end]
    checks[f'{label} requires school-scoped context'] = 'this.assertSchoolContext(u.schoolId)' in route
checks['school context rejects missing or blank school IDs'] = "if (!schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required')" in controller
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
