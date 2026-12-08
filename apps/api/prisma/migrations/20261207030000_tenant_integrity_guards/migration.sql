-- Database-level tenant integrity guards. These complement API-level schoolId filters.
-- A reference may only point to a row owned by the same school.
CREATE OR REPLACE FUNCTION edumaster_assert_same_school_reference()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  i integer;
  ref_table text;
  ref_column text;
  ref_id text;
  matches_school boolean;
BEGIN
  IF (TG_NARGS % 2) <> 0 OR TG_NARGS = 0 THEN
    RAISE EXCEPTION 'Tenant guard requires table/column argument pairs' USING ERRCODE = '22023';
  END IF;

  FOR i IN 0..((TG_NARGS / 2) - 1) LOOP
    ref_table := TG_ARGV[i * 2];
    ref_column := TG_ARGV[i * 2 + 1];
    ref_id := to_jsonb(NEW) ->> ref_column;
    IF ref_id IS NOT NULL THEN
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I WHERE id = $1::uuid AND "schoolId" = $2::uuid)', ref_table)
        INTO matches_school USING ref_id, NEW."schoolId";
      IF NOT matches_school THEN
        RAISE EXCEPTION 'Cross-school reference rejected on table %: %.% does not belong to school %', TG_TABLE_NAME, ref_table, ref_column, NEW."schoolId"
          USING ERRCODE = '23514';
      END IF;
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

-- Validate school ownership for every referenced tenant-owned record.
CREATE TRIGGER tenant_guard_students BEFORE INSERT OR UPDATE ON students
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId', 'school_classes', 'classId');

CREATE TRIGGER tenant_guard_attendance BEFORE INSERT OR UPDATE ON attendance_records
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId', 'students', 'studentId');

CREATE TRIGGER tenant_guard_fee_invoices BEFORE INSERT OR UPDATE ON fee_invoices
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId', 'students', 'studentId');

CREATE TRIGGER tenant_guard_class_teachers BEFORE INSERT OR UPDATE ON class_teachers
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId', 'school_classes', 'classId', 'teachers', 'teacherId');

CREATE TRIGGER tenant_guard_timetable BEFORE INSERT OR UPDATE ON timetable_entries
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId', 'school_classes', 'classId', 'subjects', 'subjectId', 'teachers', 'teacherId');

CREATE TRIGGER tenant_guard_homework BEFORE INSERT OR UPDATE ON homeworks
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId', 'school_classes', 'classId', 'teachers', 'teacherId');

CREATE TRIGGER tenant_guard_exams BEFORE INSERT OR UPDATE ON exams
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId', 'school_classes', 'classId', 'subjects', 'subjectId');

CREATE TRIGGER tenant_guard_exam_results BEFORE INSERT OR UPDATE ON exam_results
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId', 'exams', 'examId', 'students', 'studentId', 'teachers', 'teacherId');

CREATE TRIGGER tenant_guard_portal_accounts BEFORE INSERT OR UPDATE ON portal_accounts
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId', 'students', 'studentId', 'teachers', 'teacherId', 'guardians', 'guardianId');

-- StudentGuardian has no schoolId column; derive it from the student and compare both sides.
CREATE OR REPLACE FUNCTION edumaster_assert_guardian_student_same_school()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  student_school uuid;
  guardian_school uuid;
BEGIN
  SELECT "schoolId" INTO student_school FROM students WHERE id = NEW."studentId";
  SELECT "schoolId" INTO guardian_school FROM guardians WHERE id = NEW."guardianId";
  IF student_school IS NULL OR guardian_school IS NULL OR student_school <> guardian_school THEN
    RAISE EXCEPTION 'Cross-school guardian/student link rejected' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER tenant_guard_student_guardians BEFORE INSERT OR UPDATE ON student_guardians
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_guardian_student_same_school();
