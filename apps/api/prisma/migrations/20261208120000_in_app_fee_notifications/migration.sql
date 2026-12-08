DROP TABLE IF EXISTS "fee_notifications";
CREATE TABLE "in_app_notifications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "recipientAccountId" UUID NOT NULL,
  "invoiceId" UUID NOT NULL,
  "eventKey" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'fee',
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "in_app_notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "in_app_notifications_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "in_app_notifications_recipientAccountId_fkey" FOREIGN KEY ("recipientAccountId") REFERENCES "portal_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "in_app_notifications_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "fee_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "in_app_notifications_recipientAccountId_eventKey_key" ON "in_app_notifications"("recipientAccountId", "eventKey");
CREATE INDEX "in_app_notifications_schoolId_recipientAccountId_readAt_createdAt_idx" ON "in_app_notifications"("schoolId", "recipientAccountId", "readAt", "createdAt");
CREATE INDEX "in_app_notifications_invoiceId_createdAt_idx" ON "in_app_notifications"("invoiceId", "createdAt");
