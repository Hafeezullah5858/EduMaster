ALTER TABLE "users"
  ADD COLUMN "mfaEnabled" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN "mfaSecretEncrypted" TEXT,
  ADD COLUMN "mfaPendingSecretEncrypted" TEXT;

CREATE TABLE "user_mfa_recovery_codes" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "codeHash" TEXT NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_mfa_recovery_codes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_mfa_recovery_codes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "user_mfa_recovery_codes_codeHash_key" ON "user_mfa_recovery_codes"("codeHash");
CREATE INDEX "user_mfa_recovery_codes_userId_usedAt_idx" ON "user_mfa_recovery_codes"("userId", "usedAt");
