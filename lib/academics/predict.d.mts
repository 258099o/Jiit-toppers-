export type Grade = 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D' | 'F';
export declare const GRADE_POINTS: Record<Grade, number>;
export type SemesterResult = { semester?: number; sgpa: number; credits: number };
export declare function cgpaFrom(semesters: SemesterResult[]): { cgpa: number; credits: number; semesters: number } | null;
export declare function sgpaFromGrades(subjects: Array<{ credits: number; grade: string }>): { sgpa: number; credits: number } | null;
export declare function requiredAverage(input: { cgpa: number; credits: number; target: number; remainingCredits: number }): { required: number; achievable: boolean; alreadyMet: boolean } | null;
export declare function predictFinal(input: { semesters: SemesterResult[]; totalSemesters?: number; creditsPerSemester?: number }): {
  current: number; completedCredits: number; remainingSemesters: number; creditsPerSemester: number;
  steadySgpa: number; steady: number; trendPath: number[]; trend: number; best: number; worst: number;
} | null;
export type TrendRow = { semester: number; sgpa: number; credits: number; cgpa: number };
export declare function semesterTrend(semesters: Array<{ semester: number; sgpa: number; credits: number }>): { running: TrendRow[]; best: TrendRow; weakest: TrendRow; latest: TrendRow; change: number | null; credits: number } | null;
export declare const MARK_SCHEME: ReadonlyArray<{ key: 't1' | 't2' | 't3' | 'ta'; label: string; full: number }>;
export declare const GRADE_CUTOFFS: Array<[Grade, number]>;
export declare function gradeForPercent(percent: number, cutoffs?: Array<[Grade, number]>): Grade | null;
export declare function predictSubjectGrade(components: Array<{ obtained: number; full: number }>, cutoffs?: Array<[Grade, number]>): {
  percent: number; obtained: number; full: number; total: number; complete: boolean; grade: Grade;
  nextGrade: { grade: Grade; marks: number; outOf: number } | null;
} | null;
export declare function isLab(code?: string, name?: string): boolean;
export declare function subjectArea(code?: string): string | null;
export type GradeModel = { overall: number; theory: number; lab: number; areas: Record<string, { gp: number; n: number } | null>; subjects: number; semesters: number; spread?: number };
export declare function pointsForPercent(percent: number, cutoffs?: Array<[Grade, number]>): number | null;
export declare function learnGrades(semesters: Array<{ subjects: Array<{ code: string; name: string; gradePoint: number | null; credits: number | null }> }>): GradeModel | null;
export declare function predictGradeAuto(
  subject: { code?: string; name?: string },
  model: GradeModel | null,
  fromMarks?: ReturnType<typeof predictSubjectGrade>,
): { grade: Grade; points: number; source: 'history' | 'marks' | 'both'; low: Grade; high: Grade; confidence: 'high' | 'medium' | 'low' } | null;
