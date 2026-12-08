-- Academic delivery: subjects, teacher/class assignments, timetable, homework and exams.
CREATE TABLE "subjects" (
  "id" UUID NOT NULL, "schoolId" UUID NOT NULL, "name" TEXT NOT NULL, "code" TEXT NOT NULL,
  CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "subjects_schoolId_code_key" ON "subjects"("schoolId", "code");
CREATE INDEX "subjects_schoolId_name_idx" ON "subjects"("schoolId", "name");
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "class_teachers" (
  "id" UUID NOT NULL, "schoolId" UUID NOT NULL, "classId" UUID NOT NULL, "teacherId" UUID NOT NULL,
  "isClassLead" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "class_teachers_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "class_teachers_classId_teacherId_key" ON "class_teachers"("classId", "teacherId");
CREATE INDEX "class_teachers_schoolId_teacherId_idx" ON "class_teachers"("schoolId", "teacherId");
ALTER TABLE "class_teachers" ADD CONSTRAINT "class_teachers_classId_fkey" FOREIGN KEY ("classId") REFERENCES "school_classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "class_teachers" ADD CONSTRAINT "class_teachers_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "timetable_entries" (
  "id" UUID NOT NULL, "schoolId" UUID NOT NULL, "classId" UUID NOT NULL, "subjectId" UUID NOT NULL, "teacherId" UUID NOT NULL,
  "dayOfWeek" INTEGER NOT NULL, "startsAt" TEXT NOT NULL, "endsAt" TEXT NOT NULL, "room" TEXT,
  CONSTRAINT "timetable_entries_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "timetable_entries_schoolId_classId_dayOfWeek_idx" ON "timetable_entries"("schoolId", "classId", "dayOfWeek");
CREATE INDEX "timetable_entries_schoolId_teacherId_dayOfWeek_idx" ON "timetable_entries"("schoolId", "teacherId", "dayOfWeek");
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_classId_fkey" FOREIGN KEY ("classId") REFERENCES "school_classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "homeworks" (
  "id" UUID NOT NULL, "schoolId" UUID NOT NULL, "classId" UUID NOT NULL, "teacherId" UUID NOT NULL,
  "title" TEXT NOT NULL, "instructions" TEXT NOT NULL, "dueDate" TIMESTAMP(3), "attachmentUrl" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "homeworks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "homeworks_schoolId_classId_dueDate_idx" ON "homeworks"("schoolId", "classId", "dueDate");
ALTER TABLE "homeworks" ADD CONSTRAINT "homeworks_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "homeworks" ADD CONSTRAINT "homeworks_classId_fkey" FOREIGN KEY ("classId") REFERENCES "school_classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "homeworks" ADD CONSTRAINT "homeworks_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "exams" (
  "id" UUID NOT NULL, "schoolId" UUID NOT NULL, "classId" UUID NOT NULL, "subjectId" UUID NOT NULL,
  "title" TEXT NOT NULL, "examDate" TIMESTAMP(3) NOT NULL, "totalMarks" DECIMAL(8,2) NOT NULL,
  CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "exams_schoolId_classId_examDate_idx" ON "exams"("schoolId", "classId", "examDate");
ALTER TABLE "exams" ADD CONSTRAINT "exams_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exams" ADD CONSTRAINT "exams_classId_fkey" FOREIGN KEY ("classId") REFERENCES "school_classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exams" ADD CONSTRAINT "exams_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "exam_results" (
  "id" UUID NOT NULL, "schoolId" UUID NOT NULL, "examId" UUID NOT NULL, "studentId" UUID NOT NULL, "teacherId" UUID,
  "obtainedMarks" DECIMAL(8,2) NOT NULL, "remarks" TEXT,
  CONSTRAINT "exam_results_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "exam_results_examId_studentId_key" ON "exam_results"("examId", "studentId");
CREATE INDEX "exam_results_schoolId_studentId_idx" ON "exam_results"("schoolId", "studentId");
ALTER TABLE "exam_results" ADD CONSTRAINT "exam_results_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_results" ADD CONSTRAINT "exam_results_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_results" ADD CONSTRAINT "exam_results_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
