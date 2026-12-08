-- Harden the tenant guard introduced in Build 1.19.
-- The schools table is the tenant root and is keyed by id (it has no schoolId column).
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
      IF ref_table = 'schools' AND ref_column = 'schoolId' THEN
        EXECUTE 'SELECT EXISTS (SELECT 1 FROM schools WHERE id = $1::uuid)'
          INTO matches_school USING ref_id;
      ELSE
        EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I WHERE id = $1::uuid AND "schoolId" = $2::uuid)', ref_table)
          INTO matches_school USING ref_id, NEW."schoolId";
      END IF;
      IF NOT matches_school THEN
        RAISE EXCEPTION 'Cross-school reference rejected on table %: %.% does not belong to school %', TG_TABLE_NAME, ref_table, ref_column, NEW."schoolId"
          USING ERRCODE = '23514';
      END IF;
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

-- Prevent tenant ownership from being changed underneath already-linked records.
CREATE OR REPLACE FUNCTION edumaster_prevent_school_id_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW."schoolId" IS DISTINCT FROM OLD."schoolId" THEN
    RAISE EXCEPTION 'schoolId is immutable for tenant-owned records; create a new record in the destination school instead'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tenant_table text;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY[
    'school_admin_invitations', 'school_memberships', 'school_subscriptions',
    'academic_years', 'school_classes', 'students', 'teachers', 'guardians',
    'attendance_records', 'fee_invoices', 'subjects', 'class_teachers',
    'timetable_entries', 'homeworks', 'exams', 'exam_results', 'portal_accounts'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS tenant_school_id_immutable ON %I', tenant_table);
    EXECUTE format('CREATE TRIGGER tenant_school_id_immutable BEFORE UPDATE OF "schoolId" ON %I FOR EACH ROW EXECUTE FUNCTION edumaster_prevent_school_id_change()', tenant_table);
  END LOOP;
END;
$$;

-- StudentGuardian has no schoolId column; revalidate both sides on every insert/update.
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
