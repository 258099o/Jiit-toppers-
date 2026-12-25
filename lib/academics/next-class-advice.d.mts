export interface NextClassAttendanceSubject {
  name?: string;
  subject?: string;
  held?: number;
  total?: number;
  attended?: number;
  present?: number;
}

export interface NextClassAdvice {
  percentage: number;
  status: 'must_attend' | 'safe' | 'borderline';
  classesNeeded: number;
  canSkip: number;
  label: string;
}

export function getNextClassAdvice(input: {
  subject: string;
  subjects: NextClassAttendanceSubject[];
  target?: number;
}): NextClassAdvice | null;
