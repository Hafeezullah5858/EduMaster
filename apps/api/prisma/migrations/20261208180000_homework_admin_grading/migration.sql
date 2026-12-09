ALTER TABLE "homeworks"
  ADD COLUMN "totalMarks" DECIMAL(8,2) NOT NULL DEFAULT 100,
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "homeworks" ADD CONSTRAINT "homeworks_totalMarks_positive" CHECK ("totalMarks" > 0);
DROP INDEX IF EXISTS "homeworks_schoolId_classId_dueDate_idx";
CREATE INDEX "homeworks_schoolId_classId_isActive_dueDate_idx" ON "homeworks"("schoolId","classId","isActive","dueDate");

ALTER TABLE "homework_submissions" ADD COLUMN "obtainedMarks" DECIMAL(8,2);
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_obtainedMarks_nonnegative" CHECK ("obtainedMarks" IS NULL OR "obtainedMarks" >= 0);

CREATE OR REPLACE FUNCTION enforce_homework_grade_limit() RETURNS trigger AS $$
DECLARE max_marks DECIMAL(8,2);
BEGIN
  SELECT "totalMarks" INTO max_marks FROM homeworks WHERE id = NEW."homeworkId" AND "schoolId" = NEW."schoolId";
  IF max_marks IS NULL THEN
    RAISE EXCEPTION 'Homework must belong to the same school' USING ERRCODE = '23514';
  END IF;
  IF NEW."obtainedMarks" IS NOT NULL AND NEW."obtainedMarks" > max_marks THEN
    RAISE EXCEPTION 'Obtained homework marks cannot exceed total marks' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER homework_submission_grade_limit
  BEFORE INSERT OR UPDATE OF "schoolId","homeworkId","obtainedMarks" ON "homework_submissions"
  FOR EACH ROW EXECUTE FUNCTION enforce_homework_grade_limit();
CREATE OR REPLACE FUNCTION enforce_homework_total_marks_change() RETURNS trigger AS $$
BEGIN
  IF NEW."totalMarks" < OLD."totalMarks" AND EXISTS (
    SELECT 1 FROM homework_submissions s
    WHERE s."homeworkId" = OLD."id" AND s."schoolId" = OLD."schoolId"
      AND s."obtainedMarks" > NEW."totalMarks"
  ) THEN
    RAISE EXCEPTION 'Homework total marks cannot be lower than an awarded score' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER homework_total_marks_guard
  BEFORE UPDATE OF "totalMarks" ON "homeworks"
  FOR EACH ROW EXECUTE FUNCTION enforce_homework_total_marks_change();
