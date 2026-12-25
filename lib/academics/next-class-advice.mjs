import { calculateAttendance, calculateAttendanceForecast } from '../academic-calculations.mjs';

function normalizeSubjectName(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Pairs a timetable subject name against the student's latest attendance snapshot
 * and returns a concise, actionable attendance status for the upcoming class.
 */
export function getNextClassAdvice({ subject, subjects, target = 75 }) {
  const query = normalizeSubjectName(subject);
  if (!query || !Array.isArray(subjects) || subjects.length === 0) return null;

  const match = subjects.find(item => {
    const name = normalizeSubjectName(item?.name ?? item?.subject);
    if (!name) return false;
    return name === query || name.includes(query) || query.includes(name);
  });
  if (!match) return null;

  const held = Number(match.held ?? match.total);
  const attended = Number(match.attended ?? match.present);
  const calc = calculateAttendance({ held, attended, target });
  if (!calc.valid || calc.percentage === null) return null;

  const forecast = calculateAttendanceForecast({ held, attended, target, futureClasses: 10 });
  if (calc.classesNeeded !== null && calc.classesNeeded > 0) {
    return {
      percentage: calc.percentage,
      status: 'must_attend',
      classesNeeded: calc.classesNeeded,
      canSkip: 0,
      label: `${calc.percentage.toFixed(1)}% · Attend next ${calc.classesNeeded} to hit ${target}%`,
    };
  }

  const canSkip = forecast.valid && forecast.maxClassesToSkip !== null ? forecast.maxClassesToSkip : 0;
  return {
    percentage: calc.percentage,
    status: canSkip > 0 ? 'safe' : 'borderline',
    classesNeeded: 0,
    canSkip,
    label: canSkip > 0
      ? `${calc.percentage.toFixed(1)}% · Safe (buffer: ${canSkip} class${canSkip === 1 ? '' : 'es'})`
      : `${calc.percentage.toFixed(1)}% · On target (${target}%)`,
  };
}
