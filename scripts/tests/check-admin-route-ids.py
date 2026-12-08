from pathlib import Path

root = Path(__file__).resolve().parents[2]
modules = ('admissions', 'students', 'teachers', 'guardians', 'fees')
checks = {}
for module in modules:
    path = root / 'apps/api/src/modules' / module / f'{module}.controller.ts'
    source = path.read_text()
    checks[f'{module} controller imports ParseUUIDPipe'] = 'ParseUUIDPipe' in source.splitlines()[0]
    checks[f'{module} resource IDs are UUID-validated'] = "@Param('id', new ParseUUIDPipe()) id: string" in source
guardian = (root / 'apps/api/src/modules/guardians/guardians.controller.ts').read_text()
checks['guardian student-link IDs are UUID-validated'] = "@Param('studentId', new ParseUUIDPipe()) studentId: string" in guardian
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
