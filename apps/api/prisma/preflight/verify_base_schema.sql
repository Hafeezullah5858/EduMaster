-- Run against PostgreSQL AFTER the baseline migration exists (normally after
-- `prisma migrate deploy`). This is read-only and never changes data.
DO $$
DECLARE
  required_table text;
  required_column text;
  missing_items text[] := ARRAY[]::text[];
  table_columns jsonb := '{
    "schools": ["id", "name", "slug", "preferredLocale", "status", "createdAt", "updatedAt"],
    "users": ["id", "email", "fullName", "passwordHash", "status", "preferredLocale", "createdAt", "updatedAt"],
    "school_memberships": ["id", "schoolId", "userId", "role", "createdAt"],
    "subscription_plans": ["id", "code", "name", "billingInterval", "pricePkr", "isActive", "createdAt"],
    "school_subscriptions": ["id", "schoolId", "planId", "status", "startsAt", "endsAt", "createdAt"],
    "academic_years": ["id", "schoolId", "name", "startsOn", "endsOn", "isCurrent"],
    "school_classes": ["id", "schoolId", "name", "gradeLevel"],
    "students": ["id", "schoolId", "classId", "admissionNo", "firstName", "lastName", "dateOfBirth", "guardianName", "guardianPhone", "isActive", "createdAt"],
    "attendance_records": ["id", "schoolId", "studentId", "attendanceDate", "status"],
    "fee_invoices": ["id", "schoolId", "studentId", "invoiceNo", "amount", "dueDate", "status", "createdAt"],
    "fee_payments": ["id", "invoiceId", "amount", "method", "reference", "paidAt"]
  }'::jsonb;
  required_enum text;
BEGIN
  FOR required_table IN SELECT jsonb_object_keys(table_columns) LOOP
    IF to_regclass(format('public.%I', required_table)) IS NULL THEN
      missing_items := array_append(missing_items, 'table ' || required_table);
    ELSE
      FOR required_column IN SELECT jsonb_array_elements_text(table_columns -> required_table) LOOP
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = required_table
            AND column_name = required_column
        ) THEN
          missing_items := array_append(missing_items, 'column ' || required_table || '.' || required_column);
        END IF;
      END LOOP;
    END IF;
  END LOOP;

  FOREACH required_enum IN ARRAY ARRAY['UserStatus', 'SchoolStatus', 'SubscriptionStatus', 'AttendanceStatus'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'public' AND t.typname = required_enum
    ) THEN
      missing_items := array_append(missing_items, 'enum ' || required_enum);
    END IF;
  END LOOP;

  IF cardinality(missing_items) > 0 THEN
    RAISE EXCEPTION 'EduMaster core schema preflight failed: %. Apply/restore the approved baseline or verify the target database before continuing.', array_to_string(missing_items, ', ')
      USING ERRCODE = '42P01';
  END IF;
END;
$$;
