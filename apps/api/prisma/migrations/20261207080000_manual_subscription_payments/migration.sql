CREATE TABLE "manual_subscription_payments" (
  "id" UUID NOT NULL,
  "receiptNo" VARCHAR(40) NOT NULL,
  "schoolId" UUID NOT NULL,
  "subscriptionId" UUID NOT NULL,
  "amountPkr" DECIMAL(12,2) NOT NULL,
  "method" VARCHAR(32) NOT NULL,
  "reference" VARCHAR(120),
  "receivedAt" TIMESTAMP(3) NOT NULL,
  "notes" VARCHAR(500),
  "recordedByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "manual_subscription_payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "manual_subscription_payments_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "manual_subscription_payments_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "school_subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "manual_subscription_payments_receiptNo_key" ON "manual_subscription_payments"("receiptNo");
CREATE INDEX "manual_subscription_payments_schoolId_receivedAt_idx" ON "manual_subscription_payments"("schoolId", "receivedAt");
CREATE INDEX "manual_subscription_payments_subscriptionId_receivedAt_idx" ON "manual_subscription_payments"("subscriptionId", "receivedAt");
