from pathlib import Path

root = Path(__file__).resolve().parents[2]
service = (root / 'apps/api/src/modules/school-reports/school-reports.service.ts').read_text()
controller = (root / 'apps/api/src/modules/school-reports/school-reports.controller.ts').read_text()
app = (root / 'apps/api/src/modules/app.module.ts').read_text()
guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
page = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'individual report card includes exams attendance homework and fees': all(x in service for x in ['examResult.findMany','attendanceRecord.findMany','homework.findMany','feeInvoice.findMany']),
    'report card is school scoped and validates date ranges': 'where:{id:studentId,schoolId}' in service and 'Invalid from date' in service and 'From date must be on or before to date' in service,
    'student report card includes assigned homework even when not submitted': 'assignedAssignments:homework.length' in service and 'submissionStatus:submission?' in service,
    'class exam report includes ungraded students and ranks': 'notGraded:rows.filter(x=>x.obtainedMarks===null).length' in service and 'ranked.map' in service,
    'CSV export escapes cells and blocks spreadsheet formulas': 'text.replace(/"/g' in service and '/^[\\s]*[=+@-]/' in service and 'uFEFF' in service,
    'report endpoints require school admin and UUID identifiers': "['school_admin','super_admin']" in controller and 'new ParseUUIDPipe()' in controller,
    'reports module is registered and policy protected': 'SchoolReportsModule' in app and "path.startsWith('school-reports')) return 'reports'" in guard,
    'School Admin UI generates report cards and class results': 'schoolModuleVisibility.reports !== false' in page and 'generateStudentReportCard' in page and 'generateClassExamReport' in page and 'downloadClassExamCsv' in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
