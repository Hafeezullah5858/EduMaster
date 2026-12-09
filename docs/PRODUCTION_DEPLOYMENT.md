# EduMaster production infrastructure runbook

This runbook prepares the production database and deployment path. It does **not** mean a live server or production database has been provisioned.

## Database architecture

- PostgreSQL 16 is the supported database.
- Prisma schema: `apps/api/prisma/schema.prisma`.
- Ordered migrations: `apps/api/prisma/migrations/`.
- Production Compose stores PostgreSQL data in the persistent `edumaster_prod_pgdata` volume.
- PostgreSQL is on the private Compose network only; its port is not published to the public internet.
- API containers use `DATABASE_URL` for application connections and `DIRECT_URL` for direct migration/administration connections.
- Do not use the disposable GitHub Actions database for real school data.

## Migration verification already completed

The GitHub Actions run on the upgrade branch completed successfully against a fresh disposable PostgreSQL 16 service:
1. Prisma schema validation passed.
2. `prisma migrate deploy` applied the checked-in migration chain from an empty database.
3. `prisma migrate status` passed.
4. Prisma Client generation passed.

This is meaningful clean-database verification. Before go-live, repeat the migration procedure on a separate staging database using the exact production PostgreSQL version/settings, review the migration SQL, and test upgrade behavior with representative anonymized data. Never run `prisma migrate dev` against production.

## Server prerequisites

Use a supported Ubuntu LTS VPS. The existing planning baseline is 4 vCPU, 8 GB RAM and 100 GB SSD for a small pilot; load-test before commercial sizing. Install Docker Engine and Docker Compose. Firewall: allow SSH only from trusted IPs plus TCP 80/443. Never expose PostgreSQL or the API port directly to the public internet.

## First production database setup

1. Provision the VPS/database host under the owner's account.
2. Copy the repository to the host and create `.env.production` from `.env.production.example`.
3. Generate unique secrets on the host. Example:
   - `openssl rand -hex 32` for `POSTGRES_PASSWORD` and `MFA_ENCRYPTION_KEY`.
   - `openssl rand -base64 48` for `JWT_ACCESS_SECRET`.
4. URL-encode reserved characters in the PostgreSQL password before placing it in `DATABASE_URL` and `DIRECT_URL`.
5. Set `APP_DOMAIN`, `ACME_EMAIL`, `WEB_ORIGIN=https://<domain>` and `API_SERVER_URL=http://api:4000` for the web server's same-origin API proxy. For a separately hosted web service, set `API_SERVER_URL` to the API service's HTTPS origin (for example `https://<api-host>`)..
6. Save the environment file on the host only: `chmod 600 .env.production`. Never commit or send production secrets in chat.
7. Start PostgreSQL and wait for its health check:
   ```bash
   docker compose --env-file .env.production -f docker-compose.production.yml up -d db
   docker compose --env-file .env.production -f docker-compose.production.yml ps db
   ```
8. Apply migrations in the release process. The API container currently runs `prisma migrate deploy` before starting NestJS; keep a single API instance during initial migration. For multi-replica deployment, run migrations as a single release job before scaling API replicas.
9. Start the full stack:
   ```bash
   docker compose --env-file .env.production -f docker-compose.production.yml up -d --build
   ```
10. Check container health/logs, `https://<domain>/api/v1/health`, web access and Caddy TLS issuance.
11. Bootstrap the first Super Admin only after migrations succeed. Run `npm run bootstrap:super-admin` in `apps/api` with `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_NAME` and a strong `SUPER_ADMIN_PASSWORD` set in the server environment. Do not share the password in chat.

## Backup and restore

The repository includes:
- `scripts/backup-postgres.sh`: PostgreSQL custom-format dump, archive-catalog verification, SHA-256 checksum, manifest, restrictive file permissions, lock file, retention, status file and optional encrypted rclone off-site copy.
- `scripts/restore-postgres.sh`: checksum verification and explicit confirmation before restoring into a separate empty target database.

Run the backup script from a secured host with PostgreSQL client tools installed and `DIRECT_URL` set. Example:
```bash
DIRECT_URL='postgresql://...' EDUMASTER_BACKUP_DIR=/var/backups/edumaster scripts/backup-postgres.sh
```
Do not put the connection string in shell history; prefer a protected environment file or secret manager. Configure a daily schedule and encrypted off-site storage. Local-only backups are not disaster recovery. Test restore to a separate database at least monthly; never restore over production as a test. Agree recovery point/time objectives (RPO/RTO) before onboarding schools.

## Security and operational release gates

- Verify tenant isolation and role permissions with database-backed tests.
- Keep database private, enforce TLS for remote database connections, rotate secrets under a documented process.
- Monitor disk usage, connection saturation, database health, backup age and restore success.
- Complete dependency/vulnerability scan, load test, privacy/terms review and independent security review.
- Use backward-compatible forward migrations; a database rollback is not automatically safe.
- Configure retention and deletion policies for student records and uploaded documents.

## Owner-controlled access still required

A real production database cannot be created inside GitHub alone. The owner must provision or authorize one of:
- A VPS account for the existing self-hosted PostgreSQL 16 Compose setup; or
- A managed PostgreSQL provider account and a database instance.

Also required for full go-live: domain/DNS, production secrets entered directly in the host/provider console, and (for app-store publication) owner-controlled signing accounts.

## Current status

The migration chain has passed clean PostgreSQL 16 CI execution, and the repository includes production Compose, environment templates, and backup/restore scripts. **No live VPS, managed database instance, production credentials, or DNS domain is connected yet.** Therefore the database configuration is prepared in source, but the actual production database is not provisioned or live. Do not onboard real students or schools until staging, restore, tenant-isolation and security checks pass.
