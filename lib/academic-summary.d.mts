export type SummaryInputSubject = { id: string; code: string; name: string; credits: number; gradePoint: number | null; held: number | null; attended: number | null; target: number | null };
export type SummaryInputTerm = { id: string; label: string; academicYear: number; semesterNumber: number; subjects: SummaryInputSubject[] };
export type SubjectSummary = { id: string; code: string; name: string; credits: number; gradePoint: number | null; attendancePercent: number | null; attendanceTarget: number; belowTarget: boolean };
export type TermSummary = {
  id: string; label: string; academicYear: number; semesterNumber: number; totalCredits: number; gradedCredits: number;
  sgpa: number | null; cgpaAfter: number | null; attendancePercent: number | null; subjects: SubjectSummary[]; complete: boolean;
};
export type AcademicSummary = { terms: TermSummary[]; cgpa: number | null; gradedCredits: number; latestTerm: TermSummary | null; atRisk: SubjectSummary[] };
export function summarizeAcademics(terms: SummaryInputTerm[]): AcademicSummary;
