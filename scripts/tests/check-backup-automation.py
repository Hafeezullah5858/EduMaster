from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
backup = (ROOT / 'scripts/backup-postgres.sh').read_text()
restore = (ROOT / 'scripts/restore-postgres.sh').read_text()
cron = (ROOT / 'deploy/cron/edumaster-daily-backup.cron').read_text()
docs = (ROOT / 'docs/BUILD_1.59_BACKUP_AUTOMATION.md').read_text()

checks = {
    'custom format dump': '--format=custom' in backup,
    'archive validation before promotion': 'pg_restore --list "$TMP"' in backup,
    'checksum generation': 'sha256sum' in backup,
    'manifest generated': '\"format\":\"postgres-custom\"' in backup,
    'overlapping backup lock': 'flock -n 9' in backup,
    'failure status recorded': 'write_status failed' in backup,
    'optional encrypted remote configured as crypt': 'rclone crypt remote' in docs and 'rclone copyto' in backup,
    'retention configurable': 'EDUMASTER_BACKUP_RETENTION_DAYS' in backup,
    'restore requires checksum': 'sha256sum --check' in restore,
    'restore requires explicit confirmation': 'RESTORE-TO-EMPTY-DB' in restore,
    'restore does not use destructive clean flag': '--clean' not in restore,
    'daily cron example': '17 2 * * *' in cron,
    'live deployment limitations documented': 'no VPS, cron daemon, off-site storage, or production database' in docs,
}
for name, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + name)
assert all(checks.values()), 'Backup automation regression check failed'
print(f'All {len(checks)} backup automation checks passed.')
