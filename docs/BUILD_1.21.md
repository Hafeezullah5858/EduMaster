# EduMaster Build 1.21 — Migration-chain preflight

- Added a PostgreSQL preflight SQL script that fails early when the core tables required by the incremental migrations are absent.
- Added static migration-chain checks: ordered migration folders, migration file presence, Prisma model/table mapping coverage, and explicit verification of core-schema prerequisites.
- Added the checks to CI and exposed `npm run test:migration-chain`.

## Important migration limitation

This repository still does **not** contain a complete initial migration that creates every core table. The current migration chain assumes the core tables listed in `apps/api/prisma/preflight/verify_base_schema.sql` already exist. Run that preflight against a backup/staging copy of the target database before applying pending migrations. If any table is missing, stop: do not run `prisma migrate deploy` and do not use `prisma db push` as a production shortcut. Establish and review a proper baseline migration against the actual database first.

## Validation

Static migration-chain checks are included. They do not execute SQL against PostgreSQL and do not prove that an existing database is compatible. PostgreSQL migration execution, Prisma validation/generation, API compilation, web build, and mobile build remain to be run in an environment with dependencies and a database.
