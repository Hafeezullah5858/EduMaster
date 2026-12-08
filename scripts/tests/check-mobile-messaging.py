from pathlib import Path
root = Path(__file__).resolve().parents[2]
mobile = (root / 'apps/mobile/lib/src/edumaster_app.dart').read_text()
service = (root / 'apps/api/src/modules/portal/portal.service.ts').read_text()
checks = {
    'parent dashboard exposes assigned teacher messaging': "tr('Message teacher'" in mobile and 'teacherAssignments' in mobile,
    'teacher dashboard exposes class guardian messaging': "tr('Parent messages'" in mobile and "'/portal/teacher/classes/${cls['id']}/students'" in mobile,
    'teacher class students expose only linked guardian identities': 'guardianLinks: { select: { guardian: { select: { id: true, fullName: true } } } }' in service,
    'parent child data exposes assigned teachers': 'teacherAssignments: { where: { schoolId }, select: { teacher: { select: { id: true, firstName: true, lastName: true } } } }' in service,
    'mobile parses array response for message history': 'Future<List<dynamic>> getList(String path)' in mobile and "getList('/portal/messages/" in mobile,
    'mobile thread loads authenticated conversation': "'/portal/messages/${widget.studentId}/${widget.counterpartId}'" in mobile,
    'mobile thread sends bounded message payload': "'/portal/messages', {'studentId': widget.studentId, 'counterpartId': widget.counterpartId, 'content': content}" in mobile,
    'message composer enforces 5000 character limit': 'maxLength: 5000' in mobile,
    'conversation has loading and error states': '_loading ? const Center(child: CircularProgressIndicator())' in mobile and '_error != null' in mobile,
    'mobile supports Urdu RTL messaging': 'Directionality(textDirection: widget.urdu ? TextDirection.rtl' in mobile,
}
for name, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + name)
print(f'{sum(checks.values())}/{len(checks)} checks passed')
raise SystemExit(0 if all(checks.values()) else 1)
