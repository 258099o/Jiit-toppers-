/** An enrolment number as typed: tidied, '' when left empty, null when it cannot be one. */
export function cleanEnrolment(value) {
  const text = String(value ?? '').replace(/[\s-]+/g, '').toUpperCase();
  if (!text) return '';
  return /^[A-Z0-9]{5,20}$/.test(text) && /\d/.test(text) ? text : null;
}
