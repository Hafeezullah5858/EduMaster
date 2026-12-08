CREATE TABLE "parent_teacher_messages" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "guardianId" UUID NOT NULL,
  "teacherId" UUID NOT NULL,
  "senderAccountId" UUID NOT NULL,
  "receiverAccountId" UUID NOT NULL,
  "senderRole" "PortalRole" NOT NULL,
  "content" TEXT NOT NULL,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "parent_teacher_messages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "parent_teacher_messages_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "parent_teacher_messages_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "parent_teacher_messages_guardianId_fkey" FOREIGN KEY ("guardianId") REFERENCES "guardians"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "parent_teacher_messages_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "parent_teacher_messages_senderAccountId_fkey" FOREIGN KEY ("senderAccountId") REFERENCES "portal_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "parent_teacher_messages_receiverAccountId_fkey" FOREIGN KEY ("receiverAccountId") REFERENCES "portal_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "parent_teacher_messages_schoolId_studentId_guardianId_teacherId_createdAt_idx" ON "parent_teacher_messages"("schoolId", "studentId", "guardianId", "teacherId", "createdAt");
CREATE INDEX "parent_teacher_messages_receiverAccountId_readAt_idx" ON "parent_teacher_messages"("receiverAccountId", "readAt");

CREATE FUNCTION enforce_parent_teacher_message_tenant() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "students" s WHERE s."id" = NEW."studentId" AND s."schoolId" = NEW."schoolId")
     OR NOT EXISTS (SELECT 1 FROM "guardians" g WHERE g."id" = NEW."guardianId" AND g."schoolId" = NEW."schoolId")
     OR NOT EXISTS (SELECT 1 FROM "teachers" t WHERE t."id" = NEW."teacherId" AND t."schoolId" = NEW."schoolId")
     OR NOT EXISTS (SELECT 1 FROM "portal_accounts" a WHERE a."id" = NEW."senderAccountId" AND a."schoolId" = NEW."schoolId")
     OR NOT EXISTS (SELECT 1 FROM "portal_accounts" a WHERE a."id" = NEW."receiverAccountId" AND a."schoolId" = NEW."schoolId") THEN
    RAISE EXCEPTION 'Parent/teacher message references must belong to the same school' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "parent_teacher_messages_tenant_guard"
BEFORE INSERT OR UPDATE OF "schoolId", "studentId", "guardianId", "teacherId", "senderAccountId", "receiverAccountId"
ON "parent_teacher_messages" FOR EACH ROW EXECUTE FUNCTION enforce_parent_teacher_message_tenant();
