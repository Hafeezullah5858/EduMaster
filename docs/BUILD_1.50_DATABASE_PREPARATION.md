# EduMaster Build 1.50 — Database Preparation

## Scope

This work adds the missing first PostgreSQL migration for the 11 core tables that the existing migration chain assumed were already present:

- `schools`, `users`, `school_memberships`
- `subscription_plans`, `school_subscriptions`
- `academic_years`, `school_classes`, `students`
- `attendance_records`, `fee_invoices`, `fee_payments`

The baseline creates the four core enums (`UserStatus`, `SchoolStatus`, `SubscriptionStatus`, `AttendanceStatus`). The existing portal-account migration creates `PortalRole`. Together, the first migration and the existing additive migrations account for all 34 Prisma models and all five Prisma enums.

The existing migration `20261207020000_school_subscription_relation` adds the `school_subscriptions.schoolId` foreign key. The baseline therefore deliberately does not create that particular foreign key, preventing a duplicate-constraint failure when the full chain is applied.

## Fresh database procedure

1. Provision a new PostgreSQL database (PostgreSQL 14+ recommended) on the chosen managed database/host.
2. Set the API `DATABASE_URL` to that database using the secret manager/environment settings. Do not commit credentials to Git or share passwords in chat.
3. From `apps/api`, install dependencies, run `npx prisma validate`, and run `npx prisma migrate deploy` (or use `scripts/db/apply-migrations.sh` after dependencies are installed).
4. The migration wrapper runs `prisma/preflight/verify_base_schema.sql` after deployment. It checks baseline tables, required baseline columns and core enum types; it is read-only.
5. Generate Prisma Client and run the API build plus tenant/security integration tests against this disposable/staging database before production.
6. Create the first platform Super Admin using the documented explicit bootstrap command and a strong owner-generated password. Do not use a shared/default password.

## Existing database procedure — do not run blindly

The baseline is intended to make a fresh database possible. An existing database may already contain the 11 core tables without the baseline migration being recorded. Do not apply the baseline to such a database: it would fail because those tables already exist.

For an existing database, first take and verify a backup, inspect `_prisma_migrations`, and compare the actual core tables, columns, indexes, enum values and foreign keys with the baseline. Only when the database is demonstrably equivalent should an operator mark the baseline as already applied with Prisma's `migrate resolve --applied 20261206000000_initial_core_schema`, then deploy the remaining pending migrations. If there is any difference, stop and prepare a reviewed forward-only reconciliation migration. Never drop tables or reset a production database to make migrations pass.

## Backup, restore and migration helper scripts

- `scripts/db/backup-postgres.sh` creates a permission-restricted custom-format `pg_dump` backup and SHA-256 sidecar.
- `scripts/db/restore-postgres-into-empty-db.sh <backup.dump>` verifies the checksum and refuses to restore unless the target database has zero public tables. It never uses `--clean` or drops existing objects.
- `scripts/db/apply-migrations.sh` first takes a checksum-protected database backup, then applies committed migrations, runs the read-only baseline preflight and generates Prisma Client. It requires `pg_dump`, `psql`, Node/npm and installed Prisma dependencies. Use it only after reviewing the fresh-vs-existing database path below.

Before any production migration: take a provider snapshot or `pg_dump` backup, verify the backup artifact, and test restoration into a separate database. Configure automated encrypted off-site backups and retention in the hosting provider. A backup that has not been restored in a test is not a verified recovery plan.

## Verification status in this workspace

- 21 Python source/static regression scripts pass, including the expanded migration-chain coverage test. The backup/restore/migration shell helpers are included; their live PostgreSQL behavior still needs staging validation.
- The baseline has been checked statically against all 11 core model table definitions. All 34 mapped Prisma tables and all five enums are accounted for across the baseline and additive migrations.
- `unzip -t`/ZIP integrity is not a database test. PostgreSQL execution, Prisma validate/generate, API production compilation, and integration/E2E tests still require dependencies and a real PostgreSQL staging instance. They are not claimed as passed here.
- Do not use this package to onboard live schools until staging migration execution, restore testing, and security/runtime checks pass.
