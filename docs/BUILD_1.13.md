# EduMaster Build 1.13

## Guardian / Parent Management API

- Tenant-scoped guardian create, list, update, soft-deactivate and reactivate endpoints.
- Guardian code uniqueness is enforced per school and duplicate Prisma unique-key errors are translated to a conflict response.
- Guardian records can be linked to active students in the same school, with relationship and primary-contact metadata.
- Setting a primary guardian clears the previous primary link for that student in the same database transaction.
- Guardian/student links can be removed without deleting either record.
- List responses include linked student identity fields; inactive guardians are excluded unless an administrator requests `includeInactive=true`.
- All routes require an authenticated school administrator or super administrator. School ownership is checked server-side for both guardian and student.
- Existing historical links and portal-account records are preserved when a guardian is deactivated.

## Routes

- `GET /api/v1/guardians`
- `POST /api/v1/guardians`
- `PUT /api/v1/guardians/:id`
- `DELETE /api/v1/guardians/:id`
- `POST /api/v1/guardians/:id/reactivate`
- `POST /api/v1/guardians/:id/students`
- `DELETE /api/v1/guardians/:id/students/:studentId`

## Validation status

Source-level checks, package JSON parsing, and ZIP integrity checks are performed for this build. Full TypeScript compilation, Prisma client generation, PostgreSQL integration tests, and browser tests have not been run in this environment; do not treat this build as production-ready.
