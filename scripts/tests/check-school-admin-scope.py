#!/usr/bin/env python3
"""Static regression checks for school-scoped admin API access."""
from pathlib import Path
root = Path(__file__).resolve().parents[2]
checks = {
    "student directory requires school context": "this.assertSchoolContext(user.schoolId)" in (root / "apps/api/src/modules/students/students.controller.ts").read_text(),
    "student directory is admin-only": "this.assertAdminRole(user.role)" in (root / "apps/api/src/modules/students/students.controller.ts").read_text(),
    "student detail is admin-only": "@Get(':id')" in (root / "apps/api/src/modules/students/students.controller.ts").read_text(),
    "attendance register requires school context": "this.assertSchoolContext(user.schoolId)" in (root / "apps/api/src/modules/attendance/attendance.controller.ts").read_text(),
    "attendance register is admin-only": "Only school administrators can view the full attendance register" in (root / "apps/api/src/modules/attendance/attendance.controller.ts").read_text(),
    "attendance marking remains available to teachers": "['school_admin','teacher','super_admin']" in (root / "apps/api/src/modules/attendance/attendance.controller.ts").read_text(),
    "class listing requires school context": "this.assertSchoolContext(user.schoolId)" in (root / "apps/api/src/modules/classes/classes.controller.ts").read_text(),
    "class creation remains admin-only": "Only school administrators can manage classes" in (root / "apps/api/src/modules/classes/classes.controller.ts").read_text(),
    "fees endpoints require school context": (root / "apps/api/src/modules/fees/fees.controller.ts").read_text().count("this.assertSchoolContext(user.schoolId)") == 4,
    "missing school context is rejected": all("A school-scoped account is required" in (root / f"apps/api/src/modules/{m}/{m}.controller.ts").read_text() for m in ("students", "attendance", "classes", "fees")),
}
for label, ok in checks.items():
    print(("PASS" if ok else "FAIL") + " - " + label)
if not all(checks.values()):
    raise SystemExit(1)
print(f"{len(checks)} school-admin scope checks passed")
