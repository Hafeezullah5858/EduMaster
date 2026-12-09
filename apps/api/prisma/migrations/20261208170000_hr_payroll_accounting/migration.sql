CREATE TYPE "PayrollRunStatus" AS ENUM ('DRAFT', 'FINALIZED');
CREATE TYPE "AccountingAccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE');

CREATE TABLE "employees" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "employeeNo" TEXT NOT NULL,
  "firstName" TEXT NOT NULL,
  "lastName" TEXT,
  "department" TEXT,
  "designation" TEXT,
  "employmentType" TEXT NOT NULL DEFAULT 'PERMANENT',
  "phone" TEXT,
  "email" TEXT,
  "dateOfJoining" DATE,
  "baseSalary" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "employees_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "employees_baseSalary_nonnegative" CHECK ("baseSalary" >= 0)
);
CREATE UNIQUE INDEX "employees_schoolId_employeeNo_key" ON "employees"("schoolId","employeeNo");
CREATE INDEX "employees_schoolId_isActive_department_idx" ON "employees"("schoolId","isActive","department");
ALTER TABLE "employees" ADD CONSTRAINT "employees_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "payroll_runs" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "periodStart" DATE NOT NULL,
  "periodEnd" DATE NOT NULL,
  "status" "PayrollRunStatus" NOT NULL DEFAULT 'DRAFT',
  "totalGross" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "totalDeductions" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "totalNet" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "createdByUserId" UUID NOT NULL,
  "finalizedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payroll_runs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payroll_runs_period_check" CHECK ("periodEnd" >= "periodStart"),
  CONSTRAINT "payroll_runs_totals_check" CHECK ("totalGross" >= 0 AND "totalDeductions" >= 0 AND "totalNet" >= 0 AND "totalGross" - "totalDeductions" = "totalNet")
);
CREATE UNIQUE INDEX "payroll_runs_schoolId_periodStart_key" ON "payroll_runs"("schoolId","periodStart");
CREATE INDEX "payroll_runs_schoolId_status_periodStart_idx" ON "payroll_runs"("schoolId","status","periodStart");
ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "payroll_items" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "runId" UUID NOT NULL,
  "employeeId" UUID NOT NULL,
  "basicSalary" DECIMAL(12,2) NOT NULL,
  "allowances" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "deductions" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "netSalary" DECIMAL(12,2) NOT NULL,
  "paidAt" TIMESTAMP(3),
  "paymentMethod" TEXT,
  "paymentReference" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payroll_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payroll_items_amounts_check" CHECK ("basicSalary" >= 0 AND "allowances" >= 0 AND "deductions" >= 0 AND "netSalary" >= 0 AND "basicSalary" + "allowances" - "deductions" = "netSalary"),
  CONSTRAINT "payroll_items_payment_fields_check" CHECK (("paidAt" IS NULL AND "paymentMethod" IS NULL AND "paymentReference" IS NULL) OR ("paidAt" IS NOT NULL AND "paymentMethod" IS NOT NULL))
);
CREATE UNIQUE INDEX "payroll_items_runId_employeeId_key" ON "payroll_items"("runId","employeeId");
CREATE INDEX "payroll_items_schoolId_paidAt_runId_idx" ON "payroll_items"("schoolId","paidAt","runId");
ALTER TABLE "payroll_items" ADD CONSTRAINT "payroll_items_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payroll_items" ADD CONSTRAINT "payroll_items_runId_fkey" FOREIGN KEY ("runId") REFERENCES "payroll_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payroll_items" ADD CONSTRAINT "payroll_items_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "accounting_accounts" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "accountType" "AccountingAccountType" NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "accounting_accounts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "accounting_accounts_schoolId_code_key" ON "accounting_accounts"("schoolId","code");
CREATE INDEX "accounting_accounts_schoolId_accountType_isActive_idx" ON "accounting_accounts"("schoolId","accountType","isActive");
ALTER TABLE "accounting_accounts" ADD CONSTRAINT "accounting_accounts_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "journal_entries" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "entryNo" TEXT NOT NULL,
  "entryDate" DATE NOT NULL,
  "description" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'POSTED',
  "postedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "journal_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "journal_entries_status_check" CHECK ("status" = 'POSTED')
);
CREATE UNIQUE INDEX "journal_entries_schoolId_entryNo_key" ON "journal_entries"("schoolId","entryNo");
CREATE INDEX "journal_entries_schoolId_entryDate_createdAt_idx" ON "journal_entries"("schoolId","entryDate","createdAt");
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "journal_lines" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "entryId" UUID NOT NULL,
  "accountId" UUID NOT NULL,
  "description" TEXT,
  "debit" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "credit" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "journal_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "journal_lines_amount_check" CHECK ("debit" >= 0 AND "credit" >= 0 AND (("debit" > 0 AND "credit" = 0) OR ("credit" > 0 AND "debit" = 0)))
);
CREATE INDEX "journal_lines_schoolId_accountId_createdAt_idx" ON "journal_lines"("schoolId","accountId","createdAt");
CREATE INDEX "journal_lines_entryId_idx" ON "journal_lines"("entryId");
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounting_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION enforce_payroll_item_school_scope() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM payroll_runs r WHERE r.id = NEW."runId" AND r."schoolId" = NEW."schoolId")
     OR NOT EXISTS (SELECT 1 FROM employees e WHERE e.id = NEW."employeeId" AND e."schoolId" = NEW."schoolId") THEN
    RAISE EXCEPTION 'Payroll run and employee must belong to the same school' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER payroll_items_school_scope BEFORE INSERT OR UPDATE OF "schoolId","runId","employeeId" ON "payroll_items" FOR EACH ROW EXECUTE FUNCTION enforce_payroll_item_school_scope();

CREATE OR REPLACE FUNCTION enforce_journal_line_school_scope() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM journal_entries e WHERE e.id = NEW."entryId" AND e."schoolId" = NEW."schoolId")
     OR NOT EXISTS (SELECT 1 FROM accounting_accounts a WHERE a.id = NEW."accountId" AND a."schoolId" = NEW."schoolId") THEN
    RAISE EXCEPTION 'Journal entry and account must belong to the same school' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER journal_lines_school_scope BEFORE INSERT OR UPDATE OF "schoolId","entryId","accountId" ON "journal_lines" FOR EACH ROW EXECUTE FUNCTION enforce_journal_line_school_scope();

CREATE OR REPLACE FUNCTION prevent_posted_journal_mutation() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' OR OLD."status" = 'POSTED' THEN
    RAISE EXCEPTION 'Posted journal entries are immutable; use a reversing entry' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER journal_entries_immutable BEFORE UPDATE OR DELETE ON "journal_entries" FOR EACH ROW EXECUTE FUNCTION prevent_posted_journal_mutation();

CREATE OR REPLACE FUNCTION prevent_posted_journal_line_mutation() RETURNS trigger AS $func$
DECLARE target_entry_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN target_entry_id := OLD."entryId"; ELSE target_entry_id := NEW."entryId"; END IF;
  IF EXISTS (SELECT 1 FROM journal_entries e WHERE e.id = target_entry_id AND e."status" = 'POSTED') THEN
    RAISE EXCEPTION 'Lines of posted journal entries are immutable; use a reversing entry' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$func$ LANGUAGE plpgsql;
CREATE TRIGGER journal_lines_immutable BEFORE UPDATE OR DELETE ON "journal_lines" FOR EACH ROW EXECUTE FUNCTION prevent_posted_journal_line_mutation();

-- Deferred constraints validate the complete journal after all nested lines are inserted.
CREATE OR REPLACE FUNCTION assert_journal_entry_balanced() RETURNS trigger AS $$
DECLARE target_entry_id UUID; debit_total DECIMAL(14,2); credit_total DECIMAL(14,2);
BEGIN
  IF TG_TABLE_NAME = 'journal_entries' THEN target_entry_id := NEW."id";
  ELSIF TG_OP = 'DELETE' THEN target_entry_id := OLD."entryId";
  ELSE target_entry_id := NEW."entryId";
  END IF;
  SELECT COALESCE(SUM("debit"),0), COALESCE(SUM("credit"),0)
    INTO debit_total, credit_total FROM journal_lines WHERE "entryId" = target_entry_id;
  IF debit_total <= 0 OR debit_total <> credit_total THEN
    RAISE EXCEPTION 'Journal entry must contain equal, non-zero debit and credit totals' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
CREATE CONSTRAINT TRIGGER journal_entries_balanced
  AFTER INSERT OR UPDATE ON "journal_entries"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION assert_journal_entry_balanced();
CREATE CONSTRAINT TRIGGER journal_lines_balanced
  AFTER INSERT OR UPDATE OR DELETE ON "journal_lines"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION assert_journal_entry_balanced();

-- Newly introduced tenant-owned tables must never be reassigned to another school.
DO $$
DECLARE tenant_table text;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY[
    'employees', 'payroll_runs', 'payroll_items',
    'accounting_accounts', 'journal_entries', 'journal_lines'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER tenant_school_id_immutable BEFORE UPDATE OF "schoolId" ON %I FOR EACH ROW EXECUTE FUNCTION edumaster_prevent_school_id_change()',
      tenant_table
    );
  END LOOP;
END;
$$;
