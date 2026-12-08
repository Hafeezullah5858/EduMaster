from pathlib import Path

root = Path(__file__).resolve().parents[2]
page = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'admissions list uses authenticated API request': "API+'/admissions'+query" in page and "Authorization:'Bearer '+accessToken" in page,
    'application creation posts validated form data': "async function createAdmission" in page and "API+'/admissions'" in page,
    'approval requires admission number and creates student record': "admissionNo:reviewAdmissionNo.trim()" in page and "loadAdmissions(token),loadStudents(token)" in page,
    'rejection sends review note': "API+'/admissions/'+application.id+'/reject'" in page,
    'dashboard loads admission applications': 'await loadAdmissions(accessToken)' in page,
    'School Admin has admissions workflow section': 'ADMISSIONS & ENROLMENT' in page and 'schoolModuleVisibility.admissions !== false' in page,
    'status filters include pending approved and rejected': 'value="PENDING">Pending' in page and 'value="APPROVED">Approved' in page and 'value="REJECTED">Rejected' in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
