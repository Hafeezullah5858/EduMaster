from pathlib import Path
root = Path(__file__).resolve().parents[2]
portal = root / 'apps/api/src/modules/portal'
controller = (portal / 'portal.controller.ts').read_text()
service = (portal / 'portal.service.ts').read_text()
dto = (portal / 'teacher-workflows.dto.ts').read_text()
mobile = (root / 'apps/mobile/lib/src/edumaster_app.dart').read_text()
checks = {
    'teacher-only attendance route': "@Post('teacher/attendance')" in controller and "user.role !== 'teacher'" in controller,
    'teacher-only marks route': "@Post('teacher/results')" in controller,
    'UUID validation for class routes': "new ParseUUIDPipe()" in controller,
    'active teacher account validation': "role: 'TEACHER', isActive: true, revokedAt: null" in service,
    'class assignment required for roster': 'teacherClassStudents' in service and 'Class is not assigned to this teacher' in service,
    'attendance checks student school and active status': "where: { id: dto.studentId, schoolId, isActive: true }" in service,
    'attendance checks teacher class assignment': 'Student class is not assigned to this teacher' in service,
    'marks checks exam school': "where: { id: dto.examId, schoolId }" in service,
    'marks checks student belongs to exam class': 'classId: exam.classId, isActive: true' in service,
    'marks cannot exceed total': 'obtainedMarks > Number(exam.totalMarks)' in service,
    'marks DTO validates non-negative numeric input': '@IsNumber() @Min(0) obtainedMarks' in dto,
    'mobile attendance workflow wired': "'/portal/teacher/attendance'" in mobile,
    'mobile marks workflow wired': "'/portal/teacher/results'" in mobile,
    'mobile class roster and exams wired': "'/portal/teacher/classes/${cls['id']}/students'" in mobile and "'/portal/teacher/classes/${cls['id']}/exams'" in mobile,
}
for label, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + label)
print(f'{sum(checks.values())}/{len(checks)} checks passed')
raise SystemExit(0 if all(checks.values()) else 1)
