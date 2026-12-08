-- Portal accounts are linked only to real records in the same school.
CREATE TABLE "teachers" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "employeeNo" TEXT NOT NULL,
  "firstName" TEXT NOT NULL,
  "lastName" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "teachers_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "teachers_schoolId_employeeNo_key" ON "teachers"("schoolId", "employeeNo");
CREATE INDEX "teachers_schoolId_isActive_idx" ON "teachers"("schoolId", "isActive");
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "guardians" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "guardianCode" TEXT NOT NULL,
  "fullName" TEXT NOT NULL,
  "phone" TEXT,
  "email" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "guardians_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "guardians_schoolId_guardianCode_key" ON "guardians"("schoolId", "guardianCode");
CREATE INDEX "guardians_schoolId_phone_idx" ON "guardians"("schoolId", "phone");
ALTER TABLE "guardians" ADD CONSTRAINT "guardians_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "student_guardians" (
  "studentId" UUID NOT NULL,
  "guardianId" UUID NOT NULL,
  "relationship" TEXT,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("studentId", "guardianId")
);
CREATE INDEX "student_guardians_guardianId_idx" ON "student_guardians"("guardianId");
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_guardianId_fkey" FOREIGN KEY ("guardianId") REFERENCES "guardians"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "portal_accounts" ADD COLUMN "studentId" UUID, ADD COLUMN "teacherId" UUID, ADD COLUMN "guardianId" UUID;
CREATE UNIQUE INDEX "portal_accounts_studentId_key" ON "portal_accounts"("studentId");
CREATE UNIQUE INDEX "portal_accounts_teacherId_key" ON "portal_accounts"("teacherId");
CREATE UNIQUE INDEX "portal_accounts_guardianId_key" ON "portal_accounts"("guardianId");
ALTER TABLE "portal_accounts" ADD CONSTRAINT "portal_accounts_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "portal_accounts" ADD CONSTRAINT "portal_accounts_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "portal_accounts" ADD CONSTRAINT "portal_accounts_guardianId_fkey" FOREIGN KEY ("guardianId") REFERENCES "guardians"("id") ON DELETE CASCADE ON UPDATE CASCADE;
