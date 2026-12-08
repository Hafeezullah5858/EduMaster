# EduMaster Build 1.14 — Super Admin school registry API

## Added
- `GET /api/v1/super-admin/overview`: platform school counts by lifecycle status.
- `GET /api/v1/super-admin/schools`: tenant registry with student, teacher, and membership counts.
- `POST /api/v1/super-admin/schools`: create a school tenant in TRIAL status with validated unique slug, contact details, and locale.
- `PATCH /api/v1/super-admin/schools/:id/status`: update a tenant's status among TRIAL, ACTIVE, SUSPENDED, and CANCELLED.
- Every endpoint requires a valid staff JWT and the `super_admin` role. Ordinary school admins are explicitly denied.
- Super Admin membership validation no longer blocks access solely because the membership's associated school is suspended; this allows platform operators to inspect and reactivate a suspended tenant.

## Important operational limitation
This build creates the tenant registry record only. It does not yet invite/create the first school administrator, configure subscription billing, or provide the Super Admin web dashboard. A `super_admin` account still needs to be provisioned through a trusted operator/database bootstrap process; self-service role escalation is not exposed.

## Validation
Source-level assertions, JSON parsing, and ZIP integrity checks are performed for this build. Full NestJS compilation, Prisma client generation, PostgreSQL migration/runtime tests, and browser end-to-end tests remain unverified until dependencies and a database are available.
