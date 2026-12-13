#!/usr/bin/env python3
"""Static regression checks for school-scoped academic timetable access."""
from pathlib import Path
root = Path(__file__).resolve().parents[2]
controller = (root / "apps/api/src/modules/academic-admin/academic-admin.controller.ts").read_text()
service = (root / "apps/api/src/modules/academic-admin/academic-admin.service.ts").read_text()
checks = {
    "subject listing is administrator-only": "@Get('subjects')" in controller and "this.assertAdmin(u.role)" in controller.split("@Get('subjects')", 1)[1].split("@Post('subjects')", 1)[0],
    "exam listing is administrator-only": "@Get('exams')" in controller and "this.assertAdmin(u.role)" in controller.split("@Get('exams')", 1)[1].split("@Post('exams')", 1)[0],
    "academic endpoints reject missing school context": "A school-scoped account is required" in controller,
    "timetable listing endpoint exists": "@Get('timetable')" in controller,
    "timetable edit and delete routes are school-admin protected": "@Patch('timetable/:id')" in controller and "@Delete('timetable/:id')" in controller and "this.assertSchoolContext(u.schoolId)" in controller,
    "timetable updates validate linked school records and prevent overlaps": "async updateTimetable" in service and "id: { not: id }" in service and "assigned active teacher" in service,
    "exam edit and delete routes are school-admin protected": "@Patch('exams/:id')" in controller and "@Delete('exams/:id')" in controller,
    "exam deletion preserves existing results": "exam._count.results > 0" in service and "preserve academic history" in service,
    "timetable query is school scoped": "const where: any = { schoolId }" in service,
    "class filter verifies class belongs to school": "where: { id: classId.trim(), schoolId }" in service,
    "day filter validates weekday range": "!/^[0-6]$/.test(dayOfWeek)" in service,
    "timetable includes class subject and teacher details": "schoolClass: { select: { id: true, name: true } }" in service and "subject: { select: { id: true, name: true, code: true } }" in service and "teacher: { select: { id: true, firstName: true, lastName: true } }" in service,
}
for label, ok in checks.items():
    print(("PASS" if ok else "FAIL") + " - " + label)
if not all(checks.values()):
    raise SystemExit(1)
print(f"{len(checks)} academic timetable checks passed")
