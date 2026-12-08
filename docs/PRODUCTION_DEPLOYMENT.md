# EduMaster production infrastructure runbook

This runbook prepares the infrastructure path; it does **not** certify the current application as production-ready. The Super Admin control plane now includes tenant, billing, module, user-security, MFA, session, audit, reporting, announcement, support and platform-operations workflows. School Admin and mobile ERP workflows and production verification still remain incomplete (see IMPLEMENTATION_STATUS.md).

## Target topology

- DNS: `APP_DOMAIN` points to the public IPv4 address of the Linux VPS.
- Edge: Caddy listens on 80/443, obtains and renews HTTPS certificates, and routes `/api/*` to NestJS and other paths to Next.js.
- Application: Next.js web container and NestJS API container on a private Docker network.
- Data: PostgreSQL 16 container with a persistent Docker volume; database port is not published publicly.
- Mobile: Flutter builds use the public HTTPS API base URL. Android signing and Apple signing/store accounts are separate release requirements.

## Server prerequisites

Use a supported Ubuntu LTS VPS (initial planning baseline: 4 vCPU, 8 GB RAM, 100 GB SSD for a small pilot; capacity must be load-tested before sizing a commercial rollout). Install Docker Engine and the Docker Compose plugin. Configure firewall to allow only SSH from trusted IPs plus TCP 80/443. Do not expose PostgreSQL or the API port directly to the internet.

## First deployment

1. Register a domain and create an `A` record for the chosen host (and `AAAA` only if IPv6 is configured) pointing to the VPS. Wait for DNS propagation.
2. Copy this repository to the server and create `.env.production` from `.env.production.example`.
3. Set unique random values for `POSTGRES_PASSWORD` and `JWT_ACCESS_SECRET` (64+ random characters). Store the file with owner-only permissions (`chmod 600 .env.production`). Never commit it or send secrets in chat.
4. Set `APP_DOMAIN`, `ACME_EMAIL`, `WEB_ORIGIN=https://<domain>` and `NEXT_PUBLIC_API_BASE_URL=https://<domain>/api/v1`.
5. Ensure the API's Prisma migration history is committed under `apps/api/prisma/migrations`. The current inventory has additive migrations but does not yet contain a verified complete initial baseline for every core table; create and review that baseline against the Prisma schema in a development environment before the first production deployment. Do not use `prisma migrate dev` in production.
6. Set `MFA_ENCRYPTION_KEY` to a unique 32-byte hexadecimal secret generated with `openssl rand -hex 32`. Back it up securely; losing/changing it without a key-rotation plan makes existing encrypted MFA secrets unreadable.
7. After the reviewed baseline and all migrations have been deployed, install API dependencies, generate Prisma Client, and run `npm run bootstrap:super-admin` from `apps/api` with `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_NAME` and a strong `SUPER_ADMIN_PASSWORD` (minimum 12 characters) set in the server environment. The script creates the internal platform school and first Super Admin membership without printing the password. Existing passwords are changed only when `SUPER_ADMIN_RESET_PASSWORD=1` is explicitly set.
8. Build and start: `docker compose --env-file .env.production -f docker-compose.production.yml up -d --build`.
9. Check `docker compose ... ps` and logs. Verify `https://<domain>/api/v1/health` and the web URL. Confirm Caddy issued a valid certificate.
10. Before onboarding schools: run database migration review, tenant-isolation tests, role-permission tests, backup/restore drill, vulnerability/dependency scan, load test, privacy/terms review and independent security review.

## Database operations

- Persistent data is stored in Docker volume `edumaster_prod_pgdata`; container replacement does not remove it.
- Take encrypted off-server backups daily and retain a tested rotation (e.g. 7 daily, 4 weekly, 6 monthly). The included `scripts/backup-db.sh` creates a SQL gzip dump; schedule it with cron and copy the output to encrypted object storage. A local-only backup is not disaster recovery.
- Test restore regularly on a separate database/server using `scripts/restore-db.sh`; never test restore over production.
- Monitor disk usage, database health, backup age and restore success. Define RPO/RTO with the business owner.

## Release / rollback

Deploy immutable tagged releases, run CI, back up the database, apply reviewed forward migrations, then roll out containers. Keep the previous image tag available. Database rollback is not automatically safe; use backward-compatible migrations and a documented restore plan.

## Required owner-controlled access before go-live

- Domain registrar/DNS and VPS/cloud provider account.
- Production secrets entered directly on the server/secret manager.
- Transactional email/SMS provider credentials if those channels are enabled.
- Google Play Console and Apple Developer accounts for store publication.
- Brand assets, legal business identity, privacy policy, terms, support contacts and data-retention decisions.

## Important current limitations

This is infrastructure scaffolding, not a deployment performed on a real server. No domain, VPS, production database, production secrets, app signing credentials or store accounts are connected in this workspace. The full School Admin/Teacher/Parent/Student feature set is not yet complete, and the current database migration chain still needs a reviewed initial baseline and real PostgreSQL execution. Do not claim a live URL or accept paying tenants until the release gates above pass.
