CREATE TYPE "PortalRole" AS ENUM ('STUDENT', 'TEACHER', 'PARENT');
CREATE TABLE "portal_accounts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "role" "PortalRole" NOT NULL,
  "identifier" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "failedAttempts" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "lastLoginAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "portal_accounts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "portal_accounts_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "portal_accounts_schoolId_role_identifier_key" ON "portal_accounts"("schoolId", "role", "identifier");
CREATE INDEX "portal_accounts_schoolId_role_isActive_idx" ON "portal_accounts"("schoolId", "role", "isActive");
