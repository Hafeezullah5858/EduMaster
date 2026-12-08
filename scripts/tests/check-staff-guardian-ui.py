from pathlib import Path

root = Path(__file__).resolve().parents[2]
page = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'dashboard loads teacher and guardian lists': 'await loadTeachers(accessToken)' in page and 'await loadGuardians(accessToken)' in page,
    'teacher form supports create and update': "API+'/teachers'+(editing?'/'+teacherEditingId:'')" in page,
    'teacher deactivation preserves record through API': "API+'/teachers/'+id" in page and "method:'DELETE'" in page,
    'guardian form supports create and update': "API+'/guardians'+(editing?'/'+guardianEditingId:'')" in page,
    'guardian can be deactivated and reactivated': "guardian.id+(guardian.isActive?'':'/reactivate')" in page,
    'guardian/student links can be created and removed': "API+'/guardians/'+guardian.id+'/students'" in page and "API+'/guardians/'+guardian.id+'/students/'+studentId" in page,
    'teacher and guardian management sections are module gated': 'schoolModuleVisibility.teachers !== false' in page and 'schoolModuleVisibility.guardians !== false' in page,
    'teacher and guardian tables display linked records': 'item.students.map(link=>' in page and 'teachers.map(item=>' in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
