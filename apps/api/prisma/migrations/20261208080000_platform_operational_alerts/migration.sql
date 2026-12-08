-- Platform-level operational alerts. Events are deduplicated by alertKey.
CREATE TYPE "OperationalAlertType" AS ENUM (
  'DATABASE_BACKUP_FAILED',
  'SERVER_CONNECTION_LOST',
  'UNAUTHORIZED_LOGIN_ATTEMPT',
  'DATA_SYNC_FAILED',
  'STORAGE_CAPACITY_LOW'
);

CREATE TYPE "OperationalAlertSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');
CREATE TYPE "OperationalAlertStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED');

CREATE TABLE "platform_operational_alerts" (
  "id" UUID NOT NULL,
  "alertKey" TEXT NOT NULL,
  "type" "OperationalAlertType" NOT NULL,
  "severity" "OperationalAlertSeverity" NOT NULL,
  "status" "OperationalAlertStatus" NOT NULL DEFAULT 'OPEN',
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "source" TEXT,
  "metadata" JSONB,
  "schoolId" UUID,
  "firstOccurredAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastOccurredAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "occurrenceCount" INTEGER NOT NULL DEFAULT 1,
  "acknowledgedAt" TIMESTAMPTZ,
  "acknowledgedByUserId" UUID,
  "resolvedAt" TIMESTAMPTZ,
  "resolvedByUserId" UUID,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "platform_operational_alerts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "platform_operational_alerts_alertKey_key" UNIQUE ("alertKey"),
  CONSTRAINT "platform_operational_alerts_occurrenceCount_check" CHECK ("occurrenceCount" >= 1),
  CONSTRAINT "platform_operational_alerts_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "platform_operational_alerts_status_severity_lastOccurredAt_idx"
  ON "platform_operational_alerts"("status", "severity", "lastOccurredAt");
CREATE INDEX "platform_operational_alerts_type_status_lastOccurredAt_idx"
  ON "platform_operational_alerts"("type", "status", "lastOccurredAt");
CREATE INDEX "platform_operational_alerts_schoolId_status_lastOccurredAt_idx"
  ON "platform_operational_alerts"("schoolId", "status", "lastOccurredAt");
