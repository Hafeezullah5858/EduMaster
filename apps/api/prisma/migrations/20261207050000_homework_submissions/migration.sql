-- Student homework submissions and teacher feedback.
CREATE TABLE "homework_submissions" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "homeworkId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "responseText" TEXT NOT NULL,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "teacherFeedback" TEXT,
  "gradedAt" TIMESTAMP(3),
  CONSTRAINT "homework_submissions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "homework_submissions_homeworkId_studentId_key" ON "homework_submissions"("homeworkId", "studentId");
CREATE INDEX "homework_submissions_schoolId_studentId_submittedAt_idx" ON "homework_submissions"("schoolId", "studentId", "submittedAt");
CREATE INDEX "homework_submissions_schoolId_homeworkId_idx" ON "homework_submissions"("schoolId", "homeworkId");
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_homeworkId_fkey" FOREIGN KEY ("homeworkId") REFERENCES "homeworks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Enforce tenant ownership at the database layer as well as in the API.
CREATE TRIGGER tenant_guard_homework_submissions
BEFORE INSERT OR UPDATE ON homework_submissions
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference(
  'schools', 'schoolId', 'homeworks', 'homeworkId', 'students', 'studentId'
);

CREATE TRIGGER tenant_homework_submissions_school_id_immutable
BEFORE UPDATE OF "schoolId" ON homework_submissions
FOR EACH ROW EXECUTE FUNCTION edumaster_prevent_school_id_change();
