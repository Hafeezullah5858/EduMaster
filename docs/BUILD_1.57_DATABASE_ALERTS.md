# EduMaster Build 1.57 — Database Integrity Review and Operational Alert Foundation

## Changes made on the Build 1.56 working copy

- Corrected duplicate `School.admissionApplications` relation declarations in the Prisma schema. The school now has one unambiguous collection relation to `AdmissionApplication`.
- Added a migration-chain regression check that rejects duplicate field declarations within any Prisma model.
- Added `PlatformOperationalAlert` and three PostgreSQL enums for alert type, severity and lifecycle status.
- Added the five agreed operational alert categories:
  - `DATABASE_BACKUP_FAILED`
  - `SERVER_CONNECTION_LOST`
  - `UNAUTHORIZED_LOGIN_ATTEMPT`
  - `DATA_SYNC_FAILED`
  - `STORAGE_CAPACITY_LOW`
- Added alert deduplication key uniqueness, occurrence counter validation, school association with safe `SET NULL` deletion behavior, and indexes for status/severity, type/status and school/status queries.
- Added migration-chain regression checks for the five alert types, alert table/indexes and deduplication constraints.
- Added database tenant guards for late-added school-owned records: manual subscription payments, admission applications, school module overrides, school-targeted announcements, support tickets and operational alerts. These checks reject cross-school references; tenant ownership cannot be reassigned after creation. Existing parent/teacher message tenant checks now also receive an immutable `schoolId` guard.

## Current source verification

- Build 1.56 source ZIP integrity passed before edits.
- All 24 Python static regression scripts passed after the changes.
- Migration-chain check: 21 checks passed, including duplicate Prisma field detection and the new alert migration contract.
- All database helper shell scripts passed `bash -n` syntax checks.
- No destructive statements (`DROP TABLE`, `DROP SCHEMA`, `TRUNCATE`, `DELETE FROM`, or `DROP COLUMN`) were found in the committed migration SQL.

## Important implementation boundary

This build adds the database storage contract for operational alerts; it does **not** yet create the monitoring workers, alert API lifecycle, Admin dashboard alert UI, email/push delivery, backup scheduler, or automated storage-capacity polling. The five alert types are now represented in the database schema but must not be described as live notifications until those components are implemented and tested.

PostgreSQL Row Level Security policies are also not present in this source package. Existing API-side tenant checks and database tenant-integrity triggers are useful safeguards, but they are not a substitute for a reviewed RLS design. Any RLS rollout must account for the actual runtime database role and must be tested against cross-school access paths before production.

## Live database safety

- No Supabase credentials were read from chat or added to the source tree.
- No connection to the live Supabase project was attempted.
- No migration was applied to Supabase and no data was reset or dropped.
- `psql`, `pg_dump`, `pg_restore`, Docker and Flutter CLI are not installed in this workspace. Prisma CLI is not installed in the API workspace; a no-install validation attempt did not complete in the available time. Therefore Prisma validation, SQL execution, backup, restore and app builds remain unverified.
- Before live migration: inspect actual Supabase tables and `_prisma_migrations`, take a provider snapshot plus an external encrypted backup, verify the backup checksum, restore into a separate empty staging database, then run Prisma validation and the full migration chain there.
