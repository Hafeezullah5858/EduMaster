CREATE TABLE "fee_notifications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "invoiceId" UUID NOT NULL,
  "channel" TEXT NOT NULL DEFAULT 'sms',
  "reminderKind" TEXT NOT NULL,
  "recipient" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "providerMessageId" TEXT,
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "fee_notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fee_notifications_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "fee_notifications_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "fee_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "fee_notifications_schoolId_invoiceId_channel_reminderKind_key" ON "fee_notifications"("schoolId", "invoiceId", "channel", "reminderKind");
CREATE INDEX "fee_notifications_schoolId_status_nextAttemptAt_idx" ON "fee_notifications"("schoolId", "status", "nextAttemptAt");
CREATE INDEX "fee_notifications_invoiceId_createdAt_idx" ON "fee_notifications"("invoiceId", "createdAt");
