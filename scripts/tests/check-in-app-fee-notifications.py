#!/usr/bin/env python3
"""Static regression checks for database-backed in-app fee notifications."""
from pathlib import Path
root = Path(__file__).resolve().parents[2]
schema = (root / "apps/api/prisma/schema.prisma").read_text()
fees = (root / "apps/api/src/modules/fees/fees.service.ts").read_text()
fee_controller = (root / "apps/api/src/modules/fees/fees.controller.ts").read_text()
portal = (root / "apps/api/src/modules/portal/portal.service.ts").read_text()
portal_controller = (root / "apps/api/src/modules/portal/portal.controller.ts").read_text()
mobile = (root / "apps/mobile/lib/src/edumaster_app.dart").read_text()
migration = (root / "apps/api/prisma/migrations/20261208120000_in_app_fee_notifications/migration.sql").read_text()
checks = {
    "Prisma schema uses persistent in-app notification model": "model InAppNotification {" in schema and "model FeeNotification {" not in schema,
    "notifications are scoped to portal accounts and schools": "recipientAccountId String @db.Uuid" in schema and "@@unique([recipientAccountId, eventKey])" in schema,
    "new invoice creates voucher notification": "invoice-created" in fees and "Fee voucher available" in fees,
    "manual payment creates payment status notification": "payment-${result.payment.id}" in fees and "Fee paid" in fees,
    "notifications only target linked student and guardian accounts": "studentId: invoice.studentId" in fees and "guardianId: { in: guardianIds }" in fees,
    "portal can list notifications and unread count": "async notifications(" in portal and "unreadCount" in portal,
    "portal can mark one or all notifications read": "async markNotificationRead(" in portal and "async markAllNotificationsRead(" in portal,
    "student and parent routes are role restricted": "Student, parent or teacher portal access required" in portal_controller,
    "mobile dashboard displays in-app notifications": "_notificationsContent()" in mobile and "_markAllNotificationsRead" in mobile,
    "SMS and push queue endpoints are removed": "reminders/queue" not in fee_controller and "queueReminders" not in fees,
    "migration drops old outbox and creates in-app table": 'DROP TABLE IF EXISTS "fee_notifications"' in migration and 'CREATE TABLE "in_app_notifications"' in migration,
}
for label, ok in checks.items():
    print(("PASS" if ok else "FAIL") + " - " + label)
if not all(checks.values()):
    raise SystemExit(1)
print(f"{len(checks)} in-app fee notification checks passed")
