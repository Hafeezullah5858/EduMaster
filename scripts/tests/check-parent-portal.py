from pathlib import Path

root = Path(__file__).resolve().parents[2]
portal = (root / 'apps/api/src/modules/portal/portal.service.ts').read_text()
mobile = (root / 'apps/mobile/lib/src/edumaster_app.dart').read_text()
checks = {
    'parent child lookup remains limited to linked children in the same school': 'guardian.students: { where: { student: { schoolId } }' in portal,
    'parent API returns each child timetable and assigned homework': 'timetableEntries: { where: { schoolId }' in portal and 'homeworks: { where: { schoolId, isActive: true }' in portal,
    'parent API returns child submissions and exam results': 'homeworkSubmissions: { where: { schoolId }' in portal and 'examResults: { where: { schoolId }' in portal,
    'parent API returns linked child transport assignment': 'transportAssignment: { select: { isActive: true, pickupPoint: true' in portal,
    'Parent app renders timetable, homework and results per child': all(x in mobile for x in ['_parentTimetable(student)','_parentHomework(student)','_parentResults(student)']),
    'Parent app displays fee payments and outstanding balance': "tr('Balance', 'بقایا')" in mobile and "student['invoices']" in mobile,
    'Parent app includes linked teacher messaging, transport and announcements': '_openMessageThread(studentId:' in mobile and '_transportCard(Map<String, dynamic>.from(student[' in mobile and '_announcementsContent()' in mobile,
    'Parent app supports account-scoped offline cache and in-app notifications': 'getCached(_endpoint)' in mobile and "widget.role == 'PARENT'" in mobile and '_notificationsContent()' in mobile,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
