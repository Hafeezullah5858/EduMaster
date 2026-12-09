-- Executable tenant-isolation regression checks.
-- Runs after all Prisma migrations against a disposable PostgreSQL database.
BEGIN;

INSERT INTO schools (id, name, slug, "updatedAt") VALUES
('10000000-0000-4000-8000-000000000001', 'Tenant Guard A', 'tenant-guard-a', NOW()),
('10000000-0000-4000-8000-000000000002', 'Tenant Guard B', 'tenant-guard-b', NOW());

INSERT INTO school_classes (id, "schoolId", name) VALUES
('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Class A'),
('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'Class B');

INSERT INTO students (id, "schoolId", "classId", "admissionNo", "firstName") VALUES
('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'A-001', 'Student A'),
('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'B-001', 'Student B');

INSERT INTO guardians (id, "schoolId", "guardianCode", "fullName", "updatedAt") VALUES
('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'GA-001', 'Guardian A', NOW()),
('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'GB-001', 'Guardian B', NOW());

INSERT INTO teachers (id, "schoolId", "employeeNo", "firstName", "updatedAt") VALUES
('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'TA-001', 'Teacher A', NOW()),
('50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'TB-001', 'Teacher B', NOW());

DO $$
BEGIN
  -- A tenant-A student must not reference a tenant-B class.
  BEGIN
    INSERT INTO students (id, "schoolId", "classId", "admissionNo", "firstName")
    VALUES ('30000000-0000-4000-8000-000000000003',
      '10000000-0000-4000-8000-000000000001',
      '20000000-0000-4000-8000-000000000002', 'A-BAD', 'Invalid');
    RAISE EXCEPTION 'FAIL: cross-school class reference was accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- A student/guardian link must stay within one school.
  BEGIN
    INSERT INTO student_guardians ("studentId", "guardianId")
    VALUES ('30000000-0000-4000-8000-000000000001',
      '40000000-0000-4000-8000-000000000002');
    RAISE EXCEPTION 'FAIL: cross-school guardian link was accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- A school-A invoice cannot be attached to a school-B student.
  BEGIN
    INSERT INTO fee_invoices (id, "schoolId", "studentId", "invoiceNo", amount, "dueDate")
    VALUES ('60000000-0000-4000-8000-000000000001',
      '10000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002', 'A-CROSS-001', 100.00, NOW());
    RAISE EXCEPTION 'FAIL: cross-school fee invoice reference was accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- A school-A class assignment cannot point to a school-B teacher.
  BEGIN
    INSERT INTO class_teachers (id, "schoolId", "classId", "teacherId")
    VALUES ('70000000-0000-4000-8000-000000000001',
      '10000000-0000-4000-8000-000000000001',
      '20000000-0000-4000-8000-000000000001',
      '50000000-0000-4000-8000-000000000002');
    RAISE EXCEPTION 'FAIL: cross-school teacher assignment was accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- Tenant ownership cannot be reassigned after creation.
  BEGIN
    UPDATE students
    SET "schoolId" = '10000000-0000-4000-8000-000000000002'
    WHERE id = '30000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'FAIL: schoolId reassignment was accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$$;

-- Positive controls: valid same-school relationships must remain accepted.
INSERT INTO student_guardians ("studentId", "guardianId")
VALUES ('30000000-0000-4000-8000-000000000001',
        '40000000-0000-4000-8000-000000000001');

INSERT INTO fee_invoices (id, "schoolId", "studentId", "invoiceNo", amount, "dueDate")
VALUES ('60000000-0000-4000-8000-000000000002',
        '10000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000001', 'A-VALID-001', 100.00, NOW());

INSERT INTO class_teachers (id, "schoolId", "classId", "teacherId")
VALUES ('70000000-0000-4000-8000-000000000002',
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000001',
        '50000000-0000-4000-8000-000000000001');

ROLLBACK;
