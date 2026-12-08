#!/usr/bin/env python3
"""Static safety checks for PostgreSQL backup, restore and migration helpers."""
from pathlib import Path

root = Path(__file__).resolve().parents[2]
db = root / "scripts/db"
backup = (db / "backup-postgres.sh").read_text()
restore = (db / "restore-postgres-into-empty-db.sh").read_text()
apply = (db / "apply-migrations.sh").read_text()
checks = {
    "backup requires a direct/session-mode URL": 'DIRECT_URL:?Set DIRECT_URL' in backup,
    "migration helper requires a direct/session-mode URL": 'DIRECT_URL:?Set DIRECT_URL' in apply,
    "preflight uses the migration URL": 'psql "$DIRECT_URL"' in apply,
    "backup uses custom pg_dump format": "pg_dump --format=custom" in backup,
    "backup creates SHA-256 checksum": "sha256sum" in backup,
    "backup files are permission restricted": "umask 077" in backup and "chmod 600" in backup,
    "restore verifies checksum before restore": restore.index("sha256sum --check") < restore.index("pg_restore --exit-on-error"),
    "restore refuses non-empty public database": "if [[ \"$TABLE_COUNT\" != \"0\" ]]" in restore,
    "restore does not drop or clean target objects": "--clean" not in restore and "DROP TABLE" not in restore,
    "restore fails on SQL errors": "pg_restore --exit-on-error" in restore,
    "migration helper creates pre-migration backup": "backup-postgres.sh" in apply and apply.index("backup-postgres.sh") < apply.index("prisma migrate deploy"),
    "migration helper deploys committed migrations": "prisma migrate deploy" in apply,
    "migration helper runs read-only schema preflight": "verify_base_schema.sql" in apply,
    "migration helper generates Prisma Client": "prisma generate" in apply,
}
for label, passed in checks.items():
    print(("PASS" if passed else "FAIL") + " - " + label)
if not all(checks.values()):
    raise SystemExit(1)
print(f"{len(checks)}/{len(checks)} database operations checks passed")
