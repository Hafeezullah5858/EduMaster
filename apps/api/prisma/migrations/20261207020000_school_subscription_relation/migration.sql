-- Link school subscriptions to their owning tenant.
ALTER TABLE "school_subscriptions"
  ADD CONSTRAINT "school_subscriptions_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "school_subscriptions_schoolId_status_idx"
  ON "school_subscriptions"("schoolId", "status");
