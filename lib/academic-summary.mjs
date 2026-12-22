/**
 * Pure summaries of a student's own academic records. Inputs are plain
 * numbers (Prisma Decimals converted by the caller). Outputs are estimates.
 */

const round2 = (value) => Math.round(value * 100) / 100;

/**
 * @param {Array<{ id: string, label: string, academicYear: number, semesterNumber: number,
 *   subjects: Array<{ id: string, code: string, name: string, credits: number,
 *     gradePoint: number | null, held: number | null, attended: number | null, target: number | null }> }>} terms
 */
export function summarizeAcademics(terms) {
  const ordered = [...(Array.isArray(terms) ? terms : [])].sort(
    (a, b) => a.academicYear - b.academicYear || a.semesterNumber - b.semesterNumber,
  );

  let cumulativeCredits = 0;
  let cumulativePoints = 0;
  const termSummaries = ordered.map((term) => {
    let gradedCredits = 0;
    let points = 0;
    let totalCredits = 0;
    let held = 0;
    let attended = 0;
    const subjects = (term.subjects ?? []).map((subject) => {
      const credits = Number.isFinite(subject.credits) && subject.credits > 0 ? subject.credits : 0;
      totalCredits += credits;
      const hasGrade = Number.isFinite(subject.gradePoint) && subject.gradePoint >= 0 && subject.gradePoint <= 10;
      if (hasGrade && credits > 0) {
        gradedCredits += credits;
        points += credits * subject.gradePoint;
      }
      const hasAttendance = Number.isInteger(subject.held) && subject.held > 0 && Number.isInteger(subject.attended) && subject.attended >= 0 && subject.attended <= subject.held;
      if (hasAttendance) {
        held += subject.held;
        attended += subject.attended;
      }
      const target = Number.isFinite(subject.target) ? subject.target : 75;
      const percent = hasAttendance ? (subject.attended / subject.held) * 100 : null;
      return {
        id: subject.id,
        code: subject.code,
        name: subject.name,
        credits,
        gradePoint: hasGrade ? subject.gradePoint : null,
        attendancePercent: percent === null ? null : round2(percent),
        attendanceTarget: target,
        belowTarget: percent !== null && percent < target,
      };
    });

    const sgpa = gradedCredits > 0 ? round2(points / gradedCredits) : null;
    if (sgpa !== null) {
      cumulativeCredits += gradedCredits;
      cumulativePoints += points;
    }
    return {
      id: term.id,
      label: term.label,
      academicYear: term.academicYear,
      semesterNumber: term.semesterNumber,
      totalCredits,
      gradedCredits,
      sgpa,
      cgpaAfter: cumulativeCredits > 0 ? round2(cumulativePoints / cumulativeCredits) : null,
      attendancePercent: held > 0 ? round2((attended / held) * 100) : null,
      subjects,
      complete: subjects.length > 0 && gradedCredits === totalCredits,
    };
  });

  const latest = termSummaries.at(-1) ?? null;
  const atRisk = latest ? latest.subjects.filter((subject) => subject.belowTarget) : [];
  return {
    terms: termSummaries,
    cgpa: cumulativeCredits > 0 ? round2(cumulativePoints / cumulativeCredits) : null,
    gradedCredits: cumulativeCredits,
    latestTerm: latest,
    atRisk,
  };
}
