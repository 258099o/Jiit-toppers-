export declare function semesterEnd(today: string): string;
export declare function forecastAttendance(
  series: Array<{ date: string; held: number; attended: number }>,
  options: { today: string; end?: string; target?: number },
): { now: number; projected: number; classesLeft: number; rate: number; onTrack: boolean; needOfLeft: { attend: number; outOf: number; possible: boolean } | null } | null;
