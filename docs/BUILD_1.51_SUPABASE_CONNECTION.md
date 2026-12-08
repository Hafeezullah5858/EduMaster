# EduMaster Build 1.51 — Supabase PostgreSQL connection preparation

## Connection strategy

EduMaster uses NestJS as a persistent API service and Prisma ORM 5.22. The Prisma datasource now has two URLs:

- `DATABASE_URL`: API runtime connection. For a host that is IPv4-only, use Supabase **Session pooler** (port 5432), not Transaction pooler. Use a small Prisma `connection_limit` (initial example: 3) because the current Supabase Nano project shows a pool size of 15.
- `DIRECT_URL`: Prisma CLI migrations and PostgreSQL backup/preflight. Prefer the Direct connection (port 5432) when the deployment host supports IPv6 or the project has the IPv4 add-on. Otherwise use the Session pooler URI (port 5432).

Do not use Transaction pooler (port 6543) for this persistent NestJS API configuration. It is intended for serverless/short-lived workloads and requires prepared-statement compatibility settings.

## Configure Supabase

1. In Supabase Dashboard, open **Connect** and select **Session pooler**. Copy the exact URI and use it for `DATABASE_URL`. Do not construct the pooler hostname or username manually.
2. Select **Direct connection** and copy its URI for `DIRECT_URL`, if the deployment host can reach the IPv6 endpoint. Otherwise copy the Session pooler URI into `DIRECT_URL` too.
3. Replace the password placeholder locally on the trusted backend host. URL-encode reserved characters in the password. Require SSL.
4. Keep the real `.env` outside Git and restrict file/secret-manager access. Never put the database password or Supabase secret key in Flutter, Next.js public variables, browser code, or chat.
5. The Supabase `postgres` role is powerful. Before production onboarding, create a dedicated least-privilege Prisma role and review grants; the current migrations may require schema/DDL privileges during deployment. Keep migration credentials separate from the runtime role when the deployment process supports it.

## First deployment safety

The current Supabase project dashboard reported no migrations. Before applying anything, verify the project is empty of application tables and has no important user data. The Build 1.50 baseline is designed for a fresh database. If any of its 11 core tables already exist, stop and inspect the schema and `_prisma_migrations`; do not run baseline blindly and do not reset the project.

From `apps/api`, after dependencies are installed and the URLs are configured:

```bash
npx prisma validate
npx prisma migrate status
```

Only after confirming a fresh/empty database and taking a provider backup/snapshot, run from the repository root:

```bash
./scripts/db/apply-migrations.sh
```

The helper takes a checksum-protected `pg_dump` first, deploys committed migrations, runs a read-only preflight, and generates Prisma Client. It uses `DIRECT_URL` for migration, backup and preflight. Do not run it against a database with existing data until the existing-database reconciliation procedure in `BUILD_1.50_DATABASE_PREPARATION.md` has been followed.

## Verification boundary

This build configures the code and provides the operator runbook. It does not claim that the Supabase database has been contacted or modified. A live connection test and migrations require the owner to configure secrets on the deployment machine and run the commands there (or provide a securely connected deployment environment). The current workspace does not contain the database password, and no secret is required in this chat.

## Supabase-backed Docker deployment

A separate `docker-compose.supabase.yml` is provided; unlike the self-hosted Compose file, it does not start a second PostgreSQL server. Copy `.env.supabase.example` to a private `.env.supabase` file and populate the exact connection strings from Supabase Dashboard. Use the Compose env file explicitly, for example:

```bash
docker compose --env-file .env.supabase -f docker-compose.supabase.yml build
```

Before the first migration, verify the Supabase project contains no application tables/data that need preserving and take a provider backup/snapshot. Then run the one-shot migration service manually:

```bash
docker compose --env-file .env.supabase -f docker-compose.supabase.yml --profile migration run --rm migrate
```

Only after migration and staging checks succeed, start the web/API/proxy services:

```bash
docker compose --env-file .env.supabase -f docker-compose.supabase.yml up -d api web proxy
```

The API service deliberately starts without auto-running migrations on every restart. Migrations are a separate, explicit operator action. The one-shot container does not perform a provider snapshot or backup itself; complete the Supabase backup step first.

## Build 1.51 workspace verification

- 21/21 Python static regression scripts passed.
- Shell syntax checks passed for the database helper scripts.
- JSON and YAML syntax checks passed for package manifests, CI and Compose files.
- ZIP integrity check passed.
- `prisma validate` was attempted through the npm package runner but did not complete before the environment timeout; no Prisma validation success is claimed. `psql` and `pg_dump` are not installed in this workspace, so no live PostgreSQL connection, migration, backup or restore was performed.
