# EduMaster Build 1.28 — Super Admin School Registry Pagination

## Included
- Added a dedicated `GET /api/v1/super-admin/schools/manage` endpoint with server-side pagination.
- Supports bounded case-insensitive search across school name, slug, email, and phone.
- Supports a validated school lifecycle status filter.
- Enforces page size limits (1–100), bounded search length, stable ordering, and a consistent count/row query transaction.
- Preserves the existing `GET /super-admin/schools` array response so the current web dashboard remains compatible.
- Added a static regression suite and CI execution.

## Validation boundary
Static source assertions do not prove runtime query behavior, database indexes, authorization integration, or production readiness. NestJS compilation, Prisma validation/generation, PostgreSQL integration tests, and browser verification remain required.
