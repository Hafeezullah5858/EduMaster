CREATE TYPE "AnnouncementAudience" AS ENUM ('ALL','STUDENTS','TEACHERS','PARENTS','CLASS');
CREATE TABLE "school_announcements" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "audience" "AnnouncementAudience" NOT NULL DEFAULT 'ALL',
  "classId" UUID,
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3),
  "createdByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "school_announcements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "school_announcements_audience_class_check" CHECK (("audience" = 'CLASS' AND "classId" IS NOT NULL) OR ("audience" <> 'CLASS' AND "classId" IS NULL)),
  CONSTRAINT "school_announcements_expiry_check" CHECK ("expiresAt" IS NULL OR "expiresAt" > "publishedAt")
);
CREATE INDEX "school_announcements_schoolId_isPublished_publishedAt_idx" ON "school_announcements"("schoolId","isPublished","publishedAt");
CREATE INDEX "school_announcements_schoolId_audience_classId_idx" ON "school_announcements"("schoolId","audience","classId");
ALTER TABLE "school_announcements" ADD CONSTRAINT "school_announcements_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "school_announcements" ADD CONSTRAINT "school_announcements_classId_fkey" FOREIGN KEY ("classId") REFERENCES "school_classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION enforce_school_announcement_tenant() RETURNS trigger AS $func$
BEGIN
  IF NEW."audience" = 'CLASS' AND NEW."classId" IS NULL THEN
    RAISE EXCEPTION 'Class-targeted announcement requires a class' USING ERRCODE = '23514';
  END IF;
  IF NEW."audience" <> 'CLASS' AND NEW."classId" IS NOT NULL THEN
    RAISE EXCEPTION 'Only class-targeted announcements may specify a class' USING ERRCODE = '23514';
  END IF;
  IF NEW."classId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM school_classes c WHERE c.id = NEW."classId" AND c."schoolId" = NEW."schoolId"
  ) THEN
    RAISE EXCEPTION 'Announcement class must belong to the same school' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$func$ LANGUAGE plpgsql;
CREATE TRIGGER school_announcements_tenant_guard
  BEFORE INSERT OR UPDATE ON "school_announcements"
  FOR EACH ROW EXECUTE FUNCTION enforce_school_announcement_tenant();
CREATE TRIGGER tenant_school_id_immutable
  BEFORE UPDATE OF "schoolId" ON "school_announcements"
  FOR EACH ROW EXECUTE FUNCTION edumaster_prevent_school_id_change();
