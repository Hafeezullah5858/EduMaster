ALTER TABLE "in_app_notifications" ALTER COLUMN "invoiceId" DROP NOT NULL;
ALTER TABLE "in_app_notifications" DROP CONSTRAINT "in_app_notifications_invoiceId_fkey";
ALTER TABLE "in_app_notifications"
  ADD CONSTRAINT "in_app_notifications_invoiceId_fkey"
  FOREIGN KEY ("invoiceId") REFERENCES "fee_invoices"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
