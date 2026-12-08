# EduMaster Build 1.23

## Delivered in this increment

- Teacher portal can retrieve student rosters only for classes assigned to that teacher.
- Teacher portal can retrieve exams only for an assigned class.
- Teacher portal can mark an assigned-class student's attendance for the current date (Present, Absent, Late, Leave).
- Teacher portal can enter or update marks for a student in an exam belonging to an assigned class.
- API revalidates the active teacher portal account, tenant, class assignment, student membership and exam ownership on every operation.
- Marks are rejected if negative or above the exam's configured total.
- Flutter Teacher app exposes attendance and marks-entry actions alongside the existing homework publishing workflow.

## Validation completed

- Teacher workflow static regression checks: 14/14 passed.
- Mobile portal static integration checks: 15/15 passed.
- Tenant-integrity static checks: 10/10 passed.
- Migration-chain static checks: 10/10 passed.
- CI YAML parsed successfully.
- ZIP archive integrity checked after packaging.

## Not verified in this environment

- Flutter `dart format`, `flutter analyze`, widget tests and Android/iOS builds (Flutter SDK unavailable).
- NestJS TypeScript compilation, Prisma client generation and PostgreSQL runtime tests (Node dependencies/database unavailable).
- Production database baseline/migration application remains a blocker; see migration preflight documentation.
- App-store packaging/signing, push notifications, offline sync, student assignment submission and parent messaging are still outstanding.

This is an incremental development build, not a completed or production-ready ERP. Payment gateway remains excluded; fee handling is manual by school administrators.
