# EduMaster Build 1.12

## Teacher administration API
- Added tenant-scoped teacher list, create, update and soft-deactivate endpoints under `/api/v1/teachers`.
- School administrators and super administrators can manage teacher records; other roles are rejected.
- Employee numbers are unique per school, with duplicate conflicts translated to a clear API error.
- Teacher listing excludes inactive records by default; administrators may request `?includeInactive=true`.
- Deactivation preserves class assignments, timetable, homework and portal history. Existing portal authentication checks active teacher status.
- Teacher counts for class assignments and timetable entries are included in list results.

## Validation
- Source assertions and package JSON parsing are run for this build.
- Full dependency-backed TypeScript compilation, PostgreSQL integration tests and browser tests have not been run in this environment.
