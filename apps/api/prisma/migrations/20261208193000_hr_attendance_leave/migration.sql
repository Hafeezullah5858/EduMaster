CREATE TABLE "employee_attendance" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "employeeId" UUID NOT NULL,
  "attendanceDate" DATE NOT NULL,
  "status" TEXT NOT NULL,
  "checkInAt" TIMESTAMP(3),
  "checkOutAt" TIMESTAMP(3),
  "notes" TEXT,
  "recordedByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_attendance_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_attendance_status_check" CHECK ("status" IN ('PRESENT','ABSENT','LATE','LEAVE','HALF_DAY')),
  CONSTRAINT "employee_attendance_check_times" CHECK ("checkOutAt" IS NULL OR "checkInAt" IS NULL OR "checkOutAt" >= "checkInAt")
);
CREATE UNIQUE INDEX "employee_attendance_employeeId_attendanceDate_key" ON "employee_attendance"("employeeId","attendanceDate");
CREATE INDEX "employee_attendance_schoolId_attendanceDate_status_idx" ON "employee_attendance"("schoolId","attendanceDate","status");
ALTER TABLE "employee_attendance" ADD CONSTRAINT "employee_attendance_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_attendance" ADD CONSTRAINT "employee_attendance_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "employee_leave_requests" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "employeeId" UUID NOT NULL,
  "leaveType" TEXT NOT NULL,
  "startsOn" DATE NOT NULL,
  "endsOn" DATE NOT NULL,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "reviewNote" TEXT,
  "reviewedByUserId" UUID,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "employee_leave_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employee_leave_requests_dates_check" CHECK ("endsOn" >= "startsOn"),
  CONSTRAINT "employee_leave_requests_status_check" CHECK ("status" IN ('PENDING','APPROVED','REJECTED')),
  CONSTRAINT "employee_leave_requests_type_check" CHECK ("leaveType" IN ('CASUAL','SICK','ANNUAL','MATERNITY','PATERNITY','UNPAID','OTHER'))
);
CREATE INDEX "employee_leave_requests_schoolId_status_startsOn_endsOn_idx" ON "employee_leave_requests"("schoolId","status","startsOn","endsOn");
CREATE INDEX "employee_leave_requests_employeeId_startsOn_endsOn_idx" ON "employee_leave_requests"("employeeId","startsOn","endsOn");
ALTER TABLE "employee_leave_requests" ADD CONSTRAINT "employee_leave_requests_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_leave_requests" ADD CONSTRAINT "employee_leave_requests_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION enforce_hr_employee_school_scope() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM employees e WHERE e.id = NEW."employeeId" AND e."schoolId" = NEW."schoolId") THEN
    RAISE EXCEPTION 'HR record employee must belong to the same school' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER employee_attendance_school_scope BEFORE INSERT OR UPDATE OF "schoolId","employeeId" ON "employee_attendance" FOR EACH ROW EXECUTE FUNCTION enforce_hr_employee_school_scope();
CREATE TRIGGER employee_leave_school_scope BEFORE INSERT OR UPDATE OF "schoolId","employeeId" ON "employee_leave_requests" FOR EACH ROW EXECUTE FUNCTION enforce_hr_employee_school_scope();
