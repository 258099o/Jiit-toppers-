-- Deleting a term or subject looks up its records by these columns.
CREATE INDEX IF NOT EXISTS "AcademicImport_termId_idx" ON "AcademicImport"("termId");
CREATE INDEX IF NOT EXISTS "GradeRecord_termId_idx" ON "GradeRecord"("termId");
CREATE INDEX IF NOT EXISTS "GradeRecord_studentSubjectId_idx" ON "GradeRecord"("studentSubjectId");
CREATE INDEX IF NOT EXISTS "AttendanceSnapshot_termId_idx" ON "AttendanceSnapshot"("termId");
