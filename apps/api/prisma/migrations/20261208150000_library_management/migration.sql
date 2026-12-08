CREATE TABLE "library_books" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "isbn" TEXT,
  "title" TEXT NOT NULL,
  "author" TEXT NOT NULL,
  "publisher" TEXT,
  "category" TEXT,
  "totalCopies" INTEGER NOT NULL DEFAULT 1,
  "availableCopies" INTEGER NOT NULL DEFAULT 1,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "library_books_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "library_loans" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "bookId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "dueAt" TIMESTAMP(3) NOT NULL,
  "returnedAt" TIMESTAMP(3),
  "fineAmount" DECIMAL(8,2) NOT NULL DEFAULT 0,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "library_loans_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "library_books_schoolId_isbn_key" ON "library_books"("schoolId", "isbn");
CREATE INDEX "library_books_schoolId_isActive_title_idx" ON "library_books"("schoolId", "isActive", "title");
CREATE INDEX "library_loans_schoolId_studentId_returnedAt_dueAt_idx" ON "library_loans"("schoolId", "studentId", "returnedAt", "dueAt");
CREATE INDEX "library_loans_schoolId_bookId_returnedAt_idx" ON "library_loans"("schoolId", "bookId", "returnedAt");

ALTER TABLE "library_books" ADD CONSTRAINT "library_books_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "library_books"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
