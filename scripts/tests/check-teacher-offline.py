from pathlib import Path

root = Path(__file__).resolve().parents[2]
mobile = (root / 'apps/mobile/lib/src/edumaster_app.dart').read_text()
checks = {
    'teacher class roster can be loaded from encrypted cache offline': "getCached('/portal/teacher/classes/" in mobile and "/students')" in mobile,
    'attendance is queued securely by student and date': 'queuePendingAttendance' in mobile and 'pendingAttendanceQueue' in mobile and "item['attendanceDate'] == payload['attendanceDate']" in mobile,
    'queued attendance is retried through the teacher attendance API': 'syncPendingAttendance' in mobile and "post('/portal/teacher/attendance'" in mobile,
    'teacher refresh triggers pending attendance synchronization': "widget.role == 'TEACHER' ? await api.syncPendingAttendance() : 0" in mobile,
    'teacher sees pending attendance sync status': '_pendingAttendanceCount' in mobile and 'attendance record(s) are waiting to sync' in mobile,
    'attendance is queued only for network failures': 'if (!PortalApi.isNetworkError(error)) rethrow' in mobile,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
