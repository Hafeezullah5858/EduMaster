from pathlib import Path
root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
service = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
controller = (root / 'apps/api/src/modules/super-admin/super-admin.controller.ts').read_text()
web = (root / 'apps/web/app/page.tsx').read_text()
dto = (root / 'apps/api/src/modules/super-admin/super-admin.dto.ts').read_text()
migration = (root / 'apps/api/prisma/migrations/20261207080000_manual_subscription_payments/migration.sql').read_text()
checks = {
 'manual payment model and mapping': 'model ManualSubscriptionPayment {' in schema and '@@map("manual_subscription_payments")' in schema,
 'payment links to school and subscription': 'school School @relation(fields: [schoolId]' in schema and 'subscription SchoolSubscription @relation(fields: [subscriptionId]' in schema,
 'additive migration creates ledger': 'CREATE TABLE "manual_subscription_payments"' in migration,
 'receipt number is unique': 'manual_subscription_payments_receiptNo_key' in migration and 'receiptNo String @unique' in schema,
 'manual payment methods constrained': "@IsIn(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'OTHER'])" in dto,
 'positive PKR amount validated': '@Min(0.01)' in dto and 'amountPkr Decimal @db.Decimal(12,2)' in schema,
 'school and subscription ownership checked': "where: { id: dto.subscriptionId, schoolId }" in service,
 'payment and audit event atomic': "action: 'subscription.payment.recorded'" in service and 'tx.platformAuditLog.create' in service,
 'payment history paginated': 'pageSize must be a whole number from 1 to 100' in service and 'skip: (page - 1) * pageSize' in service,
 'receipt lookup is school scoped': 'where: { id: paymentId, schoolId }' in service,
 'super admin payment routes protected': "@Post('schools/:id/manual-payments')" in controller and "@Get('schools/:id/manual-payments/:paymentId/receipt')" in controller and 'this.assertSuperAdmin(user.role)' in controller,
 'no payment gateway integrated': 'paymentGatewayUsed: false' in service,
 'Super Admin UI records SaaS payments': 'recordPlatformPayment' in web and 'manual-payments' in web,
 'Super Admin UI prints receipt': 'printPlatformReceipt' in web and 'window.print()' in web,
}
failed=[k for k,v in checks.items() if not v]
for k,v in checks.items(): print(('PASS' if v else 'FAIL')+' '+k)
print(f'{len(checks)-len(failed)}/{len(checks)} checks passed')
if failed: raise SystemExit(1)
