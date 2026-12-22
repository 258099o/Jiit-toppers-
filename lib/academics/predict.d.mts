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
