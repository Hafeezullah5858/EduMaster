# Build 1.59 — Verified Database Backup & Restore Automation

## Included

- PostgreSQL custom-format backup (`pg_dump -Fc`) with restrictive file permissions.
- Archive readability check (`pg_restore --list`) before the backup is considered successful.
- SHA-256 checksum and JSON manifest for each backup.
- A lock prevents overlapping scheduled runs.
- Machine-readable success/failure status file for a future monitoring agent.
- Configurable local retention (default 14 days).
- Optional off-site upload through an explicitly configured **rclone crypt remote**. Do not use a plain remote for student/parent/financial data.
- Separate restore command that verifies checksum and archive readability, requires explicit confirmation, and restores only to a separately prepared empty target database. It never drops production objects.
- Daily cron example at `deploy/cron/edumaster-daily-backup.cron`.

## Host setup

Install PostgreSQL client utilities (`pg_dump`, `pg_restore`), `flock`, `sha256sum`, and `rclone` only if off-site copy is configured. Create `/etc/edumaster/backup.env` with owner-only permissions (`chmod 600`) and set:

- `DIRECT_URL`: direct PostgreSQL connection URI; do not use a transaction pooler for `pg_dump`.
- `EDUMASTER_BACKUP_DIR`: protected backup directory on a separate mounted disk where possible.
- `EDUMASTER_BACKUP_RETENTION_DAYS`: local retention days (minimum 1).
- `EDUMASTER_BACKUP_RCLONE_REMOTE`: optional rclone **crypt** remote path, e.g. `edumaster-crypt:daily`.
- `EDUMASTER_BACKUP_STATUS_FILE`: optional status JSON path.

Install the cron file after changing `/opt/edumaster` to the actual deployment path. Keep the environment file and rclone crypt configuration readable only by the backup service account. Backups contain sensitive school data: encrypt at rest and in transit, restrict access, and test restore on an isolated database.

## Manual operations

Create and verify a backup:

```bash
DIRECT_URL='postgresql://...' EDUMASTER_BACKUP_DIR=/secure/backups scripts/backup-postgres.sh
```

Restore to a separate, empty recovery database (not production):

```bash
RESTORE_DATABASE_URL='postgresql://...' scripts/restore-postgres.sh /secure/backups/edumaster-postgres-YYYYMMDDTHHMMSSZ.dump
```

## Limitations / release gate

- This is host-side automation; no VPS, cron daemon, off-site storage, or production database is connected/configured by this ZIP.
- A status JSON file is produced, but it is not yet wired to the authenticated Super Admin alert API or push notifications. A monitor must alert if the file reports failure or if its timestamp is older than the backup SLA.
- `pg_restore --list` checks archive readability, not full recoverability. Perform a scheduled isolated restore drill and application-level checks before claiming disaster-recovery readiness.
- Never run a restore against production as a test. Set RPO/RTO and retention policy with the school operator.
