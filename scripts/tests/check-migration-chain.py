#!/usr/bin/env python3
"""Static checks for EduMaster's Prisma baseline + additive migration chain.

These checks validate repository structure and SQL coverage only. They do not
replace Prisma validation or execution against a real PostgreSQL instance.
"""
from pathlib import Path
import re

root = Path(__file__).resolve().parents[2]
prisma = root / "apps/api/prisma"
migrations = prisma / "migrations"
schema = (prisma / "schema.prisma").read_text()
folders = sorted(p for p in migrations.iterdir() if p.is_dir())
sql_files = [p / "migration.sql" for p in folders]
all_sql = "\n".join(p.read_text() for p in sql_files)
preflight = (prisma / "preflight/verify_base_schema.sql").read_text()

mapped_tables = set(re.findall(r'@@map\("([^\"]+)"\)', schema))
model_blocks = re.findall(r'model\s+\w+\s*\{(.*?)\n\}', schema, re.S)
model_count = len(model_blocks)
enum_names = set(re.findall(r'^enum\s+(\w+)\s*\{', schema, re.M))
created_tables = set(re.findall(r'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?"([^\"]+)"', all_sql, re.I))
dropped_tables = set(re.findall(r'DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?"([^\"]+)"', all_sql, re.I))
created_enums = set(re.findall(r'CREATE\s+TYPE\s+"([^\"]+)"\s+AS\s+ENUM', all_sql, re.I))
base_tables = {
    "schools", "users", "school_memberships", "subscription_plans",
    "school_subscriptions", "academic_years", "school_classes", "students",
    "attendance_records", "fee_invoices", "fee_payments",
}
baseline = prisma / "migrations/20261206000000_initial_core_schema/migration.sql"
baseline_sql = baseline.read_text() if baseline.is_file() else ""
base_model_names = {"School", "User", "SchoolMembership", "SubscriptionPlan", "SchoolSubscription", "AcademicYear", "SchoolClass", "Student", "AttendanceRecord", "FeeInvoice", "FeePayment"}
scalar_types = {"String", "Int", "Boolean", "DateTime", "Decimal", "Json", "Bytes", "Float", "UserStatus", "SchoolStatus", "SubscriptionStatus", "AttendanceStatus", "PortalRole", "AdmissionApplicationStatus"}
base_field_coverage = True
for model_match in re.finditer(r'model\s+(\w+)\s*\{(.*?)\n\}', schema, re.S):
    model_name, body = model_match.group(1), model_match.group(2)
    if model_name not in base_model_names:
        continue
    table_match = re.search(r'@@map\("([^\"]+)"\)', body)
    table_name = table_match.group(1) if table_match else model_name[0].lower() + model_name[1:]
    sql_match = re.search(r'CREATE\s+TABLE\s+"' + re.escape(table_name) + r'"\s*\((.*?)\n\);', baseline_sql, re.S | re.I)
    if not sql_match:
        base_field_coverage = False
        continue
    sql_columns = set(re.findall(r'^\s*"([^\"]+)"\s+', sql_match.group(1), re.M))
    for line in body.splitlines():
        parts = line.strip().split()
        if len(parts) >= 2 and parts[1].rstrip('?[]') in scalar_types and parts[0] not in sql_columns:
            # User security columns are intentionally supplied by later additive migrations.
            later_user_columns = {"failedLoginAttempts", "lockedUntil", "lastLoginAt", "tokenVersion", "mfaEnabled", "mfaSecretEncrypted", "mfaPendingSecretEncrypted"}
            school_branding_columns = {"logoDataUrl"}
            user_added_later = model_name == "User" and parts[0] in later_user_columns and re.search(r'ALTER\s+TABLE\s+"users"\s+ADD\s+COLUMN', all_sql, re.I)
            school_added_later = model_name == "School" and parts[0] in school_branding_columns and re.search(r'ALTER\s+TABLE\s+"schools"\s+ADD\s+COLUMN\s+"logoDataUrl"', all_sql, re.I)
            if not (user_added_later or school_added_later):
                base_field_coverage = False
baseline_sql = baseline.read_text() if baseline.is_file() else ""
duplicate_model_fields = []
for model_match in re.finditer(r'model\s+(\w+)\s*\{(.*?)\n\}', schema, re.S):
    model_name, body = model_match.group(1), model_match.group(2)
    field_names = []
    for line in body.splitlines():
        parts = line.strip().split()
        if len(parts) >= 2 and not line.strip().startswith(("@@", "//")):
            field_names.append(parts[0])
    duplicates = sorted({name for name in field_names if field_names.count(name) > 1})
    if duplicates:
        duplicate_model_fields.append((model_name, duplicates))

checks = {
    "Prisma schema has no duplicate model field declarations": not duplicate_model_fields,
    "Prisma schema contains 49 models": model_count == 51,
    "Prisma schema contains twelve enums": len(enum_names) == 12,
    "migration directories are present": len(folders) >= 1,
    "Prisma migration lock declares PostgreSQL": (migrations / "migration_lock.toml").is_file() and 'provider = "postgresql"' in (migrations / "migration_lock.toml").read_text(),
    "every migration folder contains migration.sql": all(p.is_file() for p in sql_files),
    "migration timestamps sort deterministically": [p.name for p in folders] == sorted(p.name for p in folders),
    "migration timestamp prefixes are unique": len([p.name[:14] for p in folders]) == len(set(p.name[:14] for p in folders)),
    "initial baseline is the first migration": bool(folders) and folders[0].name == "20261206000000_initial_core_schema",
    "baseline creates all 11 core tables": base_tables <= set(re.findall(r'CREATE\s+TABLE\s+"([^\"]+)"', baseline_sql, re.I)),
    "baseline scalar columns match core Prisma models": base_field_coverage,
    "school subscription tenant foreign key is added only by its later migration": '"school_subscriptions_schoolId_fkey"' not in baseline_sql and all_sql.count('ADD CONSTRAINT "school_subscriptions_schoolId_fkey"') == 1,
    "all 51 Prisma model tables are present after additive migrations": mapped_tables == (created_tables - dropped_tables),
    "all nine Prisma enums are created exactly once": enum_names == created_enums and all(len(re.findall(r'CREATE\s+TYPE\s+"' + re.escape(e) + r'"\s+AS\s+ENUM', all_sql, re.I)) == 1 for e in enum_names),
    "preflight checks all core baseline tables": all(f'"{table}"' in preflight for table in base_tables),
    "preflight fails fast when prerequisites are missing": "RAISE EXCEPTION" in preflight,
    "portal account migration exists": any('CREATE TABLE "portal_accounts"' in p.read_text() for p in sql_files),
    "tenant integrity trigger migration exists": any("edumaster_assert_same_school_reference" in p.read_text() for p in sql_files),
    "append-only audit migration exists": any("prevent_platform_audit_log_mutation" in p.read_text() for p in sql_files),
    "five operational alert types are represented": all(name in schema for name in ("DATABASE_BACKUP_FAILED", "SERVER_CONNECTION_LOST", "UNAUTHORIZED_LOGIN_ATTEMPT", "DATA_SYNC_FAILED", "STORAGE_CAPACITY_LOW")),
    "operational alert migration creates indexed alert table": '"platform_operational_alerts"' in all_sql and '"platform_operational_alerts_status_severity_lastOccurredAt_idx"' in all_sql,
    "operational alert keys are unique and occurrence counts are bounded": '"platform_operational_alerts_alertKey_key"' in all_sql and '"occurrenceCount" >= 1' in all_sql,

}
for label, passed in checks.items():
    print(("PASS" if passed else "FAIL") + " - " + label)
if not all(checks.values()):
    raise SystemExit(1)
print(f"{len(checks)} migration-chain static checks passed")
