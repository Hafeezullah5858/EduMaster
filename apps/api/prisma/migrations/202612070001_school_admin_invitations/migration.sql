CREATE TABLE "school_admin_invitations" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "school_admin_invitations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "school_admin_invitations_tokenHash_key" ON "school_admin_invitations"("tokenHash");
CREATE INDEX "school_admin_invitations_schoolId_email_idx" ON "school_admin_invitations"("schoolId", "email");
CREATE INDEX "school_admin_invitations_expiresAt_idx" ON "school_admin_invitations"("expiresAt");
ALTER TABLE "school_admin_invitations" ADD CONSTRAINT "school_admin_invitations_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
