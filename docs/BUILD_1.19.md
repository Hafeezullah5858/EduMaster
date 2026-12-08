# EduMaster Build 1.19 — Database tenant-integrity guards

## Implemented
- Added PostgreSQL trigger-based tenant integrity checks for student/class, attendance/student, fee-invoice/student, class/teacher assignment, timetable/class/subject/teacher, homework/class/teacher, exam/class/subject, exam-result/exam/student/teacher, and portal-account/person links.
- Added a guardian/student link guard that compares the school ownership of both linked records.
- The guards reject cross-school references with PostgreSQL constraint-violation SQLSTATE `23514`, including writes that bypass the NestJS service layer.
- These database guards complement, and do not replace, the API's tenant-scoped authorization and query filters.

## Deployment notes
- Apply the new migration only after the existing core tables and earlier migrations are present.
- Existing rows are not retroactively scanned or repaired by trigger creation. Before applying this migration to a populated database, run tenant-integrity audits and repair any inconsistent legacy references.
- The migration's assumptions about the existing base schema must be checked against the actual target PostgreSQL database. The repository does not currently include a complete initial migration for every core table.

## Validation and limitations
- Source-level checks and ZIP integrity are performed for this build.
- PostgreSQL execution of the migration, Prisma generation, API compilation, automated tenant-attack tests, and live database tests have not been run in this environment.
- This is an incremental security improvement, not a production-readiness certification.
