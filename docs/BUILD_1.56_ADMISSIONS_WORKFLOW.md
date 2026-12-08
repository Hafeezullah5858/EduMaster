# Build 1.56 — Admissions workflow

## Added
- School-scoped admission application intake and status filtering (PENDING, APPROVED, REJECTED).
- School administrator-only API routes protected by JWT and mandatory school context.
- Requested-class ownership validation at intake and again during approval.
- Approval creates the student and marks the application approved in one Serializable Prisma transaction.
- Duplicate admission numbers and concurrent review attempts return conflict errors.
- Rejection is limited to pending applications and records an optional review note.
- Added PostgreSQL enum/table/indexes and Prisma relations through an additive migration.

## Verification
- Static regression suite: 24 Python scripts passed.
- Admissions-specific checks: 13 passed.
- ZIP integrity is checked after packaging.

## Not yet verified
- Prisma schema validation/client generation and NestJS TypeScript compilation.
- Migration execution against the user's Supabase database.
- Runtime/API integration tests, UI integration, and cross-tenant tests against PostgreSQL.
- No production deployment is implied by this build.
