CREATE TABLE "platform_audit_logs" (
  "id" UUID NOT NULL,
  "actorUserId" UUID,
  "action" VARCHAR(120) NOT NULL,
  "entityType" VARCHAR(80) NOT NULL,
  "entityId" UUID,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "platform_audit_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "platform_audit_logs_createdAt_id_idx" ON "platform_audit_logs"("createdAt", "id");
CREATE INDEX "platform_audit_logs_actorUserId_createdAt_idx" ON "platform_audit_logs"("actorUserId", "createdAt");
CREATE INDEX "platform_audit_logs_entityType_entityId_createdAt_idx" ON "platform_audit_logs"("entityType", "entityId", "createdAt");
