/**
 * JIIT Noida B.Tech programmes, as listed on the official programmes page
 * (https://www.jiit.ac.in/prospective-student/ug-programmes/b-tech, checked
 * December 2026). Codes are this site's own short labels.
 */
export const BRANCHES = /** @type {const} */ ([
  { code: 'CSE', short: 'CSE', name: 'Computer Science and Engineering' },
  { code: 'IT', short: 'IT', name: 'Information Technology' },
  { code: 'ECE', short: 'ECE', name: 'Electronics and Communication Engineering' },
  { code: 'BT', short: 'Biotech', name: 'Biotechnology' },
  { code: 'CSE-CS', short: 'CSE (Cyber Security)', name: 'Computer Science and Engineering (Cyber Security)' },
  { code: 'AIML', short: 'AI & ML', name: 'Artificial Intelligence and Machine Learning' },
  { code: 'MNC', short: 'Maths & Computing', name: 'Mathematics and Computing' },
  { code: 'ECM', short: 'ECM', name: 'Electronics and Computer Engineering' },
  { code: 'VLSI', short: 'VLSI', name: 'Electronics Engineering (VLSI Design and Technology)' },
  { code: 'ACT', short: 'ECE (ACT)', name: 'Electronics and Communication (Advanced Communication Technology)' },
  { code: 'RAI', short: 'Robotics & AI', name: 'Robotics and Artificial Intelligence' },
]);

export const BRANCH_CODES = BRANCHES.map(branch => branch.code);

/** @param {string | null | undefined} code */
export function branchByCode(code) {
  return BRANCHES.find(branch => branch.code === code) ?? null;
}
