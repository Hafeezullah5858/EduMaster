from pathlib import Path

root = Path(__file__).resolve().parents[2]
page = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'dashboard loads subjects, timetable and exams': 'async function loadAcademic' in page and "fetch(API+'/academic-admin/subjects'" in page and "fetch(API+'/academic-admin/timetable'" in page and "fetch(API+'/academic-admin/exams'" in page,
    'school admin can create classes and subjects': 'async function createClass' in page and 'async function createSubject' in page,
    'teacher can be assigned to a class with class lead flag': 'async function assignTeacherToClass' in page and 'isClassLead:assignClassLead' in page,
    'timetable form captures day and time and posts to API': 'async function createTimetableEntry' in page and 'dayOfWeek:Number(ttDay)' in page,
    'exam form creates class and subject exam': 'async function createExamRecord' in page and "API+'/academic-admin/exams'" in page,
    'result form saves marks for a student': 'async function saveExamResult' in page and "API+'/academic-admin/results'" in page,
    'result student list is constrained to exam class ID': 'st.classId===exam.classId' in page,
    'academic management is module gated': 'schoolModuleVisibility.academics !== false' in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
