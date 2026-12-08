# EduMaster Build 1.20 — Tenant guard hardening

## Changes
- Corrected the PostgreSQL tenant-reference helper for the `schools` root table. Schools are keyed by `id`; unlike tenant-owned tables, they do not contain a `schoolId` column. The original Build 1.19 trigger passed `schools` through the generic tenant-owned lookup and would fail when a guarded row was inserted or updated. The forward migration replaces the helper function while retaining the existing triggers.
- Added database triggers that reject changing `schoolId` on existing tenant-owned records. This prevents an existing student, teacher, invoice, class or other linked row from being moved between tenants and leaving relationships inconsistent.
- Retained the guardian/student same-school validation.
- Added repeatable static regression checks and wired them into the API package scripts and CI.

## Validation
- `python3 scripts/tests/check-tenant-guard-migration.py`: 10/10 checks passed.
- ZIP integrity check passed after packaging.
- PostgreSQL migration execution, populated-database audit, Prisma validation/generation, and NestJS build have not been run here. The original base migration history is still incomplete; apply only after comparing all migrations with the target database schema and backing up the database.

## Important
This build fixes a defect in the previous tenant-guard helper, but it does not certify the database or application as production-ready. Existing records need an explicit tenant-integrity audit before the migration is applied. Tenant `schoolId` changes are intentionally rejected; cross-tenant data transfers must use a separately designed, audited migration process.
