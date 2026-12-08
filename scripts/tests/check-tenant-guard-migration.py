#!/usr/bin/env python3
"""Static regression checks for tenant guard SQL; DB execution is a separate deployment test."""
from pathlib import Path

root = Path(__file__).resolve().parents[2]
base = root / "apps/api/prisma/migrations/20261207030000_tenant_integrity_guards/migration.sql"
hardening = root / "apps/api/prisma/migrations/20261207040000_tenant_guard_hardening/migration.sql"
coverage = root / "apps/api/prisma/migrations/20261208090000_tenant_guard_coverage/migration.sql"
base_sql = base.read_text()
sql = hardening.read_text()
coverage_sql = coverage.read_text()
checks = {
    "original migration attaches school root check": "'schools', 'schoolId'" in base_sql,
    "school root check queries schools.id only": "FROM schools WHERE id = $1::uuid" in sql,
    "tenant-owned references still check schoolId": '"schoolId" = $2::uuid' in sql,
    "cross-school references raise check violation": "USING ERRCODE = '23514'" in sql,
    "schoolId reassignment is rejected": 'NEW."schoolId" IS DISTINCT FROM OLD."schoolId"' in sql,
    "tenant ownership trigger includes students": "'students'" in sql,
    "tenant ownership trigger includes attendance": "'attendance_records'" in sql,
    "tenant ownership trigger includes invoices": "'fee_invoices'" in sql,
    "tenant ownership trigger includes portal accounts": "'portal_accounts'" in sql,
    "guardian/student cross-tenant check retained": "student_school <> guardian_school" in sql,
    "manual subscription payments verify same-school subscription": "manual_subscription_payments" in coverage_sql and "'school_subscriptions', 'subscriptionId'" in coverage_sql,
    "admission applications verify class and student ownership": "'school_classes', 'requestedClassId', 'students', 'studentId'" in coverage_sql,
    "school module settings validate school root": "tenant_guard_school_module_settings" in coverage_sql,
    "school-targeted announcements and support tickets validate school root": "tenant_guard_platform_announcements" in coverage_sql and "tenant_guard_support_tickets" in coverage_sql,
    "operational alerts validate optional school root": "tenant_guard_platform_operational_alerts" in coverage_sql,
    "late-added tenant tables cannot change schoolId": all(name in coverage_sql for name in ("manual_subscription_payments", "admission_applications", "school_module_settings", "platform_announcements", "support_tickets", "platform_operational_alerts", "parent_teacher_messages")) and "edumaster_prevent_school_id_change()" in coverage_sql,
}
for label, passed in checks.items():
    print(("PASS" if passed else "FAIL") + " - " + label)
if not all(checks.values()):
    raise SystemExit(1)
print(f"{len(checks)} tenant migration static checks passed")
