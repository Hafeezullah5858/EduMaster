# Build 1.53 — Academic timetable read API and access controls

## Changes
- Added `GET /api/v1/academic-admin/timetable` for School Admin and school-scoped Super Admin accounts.
- Supports optional `classId` and `dayOfWeek` filters. A supplied class is first verified to belong to the caller's school; weekday input is restricted to `0` through `6`.
- Returns timetable entries ordered by weekday and start time, with class, subject, and teacher display details.
- Tightened subject and exam listing routes so only school administrators can read those administrative catalogs, and both routes require an explicit school context.

## Verification
- Static regression suite: 23 Python scripts passed.
- ZIP integrity checked after packaging.
- TypeScript compilation, Prisma validation, live database queries, and runtime authorization tests have not been run because the required dependency installation and staging database are not available in this environment.
