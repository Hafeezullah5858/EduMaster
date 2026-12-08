CREATE TYPE "AdmissionApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TABLE "admission_applications" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "firstName" TEXT NOT NULL,
  "lastName" TEXT,
  "dateOfBirth" TIMESTAMP(3),
  "guardianName" TEXT NOT NULL,
  "guardianPhone" TEXT NOT NULL,
  "requestedClassId" UUID,
  "status" "AdmissionApplicationStatus" NOT NULL DEFAULT 'PENDING',
  "reviewNote" TEXT,
  "studentId" UUID,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "admission_applications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admission_applications_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "admission_applications_requestedClassId_fkey" FOREIGN KEY ("requestedClassId") REFERENCES "school_classes"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "admission_applications_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "admission_applications_schoolId_status_createdAt_idx" ON "admission_applications"("schoolId", "status", "createdAt");
CREATE UNIQUE INDEX "admission_applications_studentId_key" ON "admission_applications"("studentId");
