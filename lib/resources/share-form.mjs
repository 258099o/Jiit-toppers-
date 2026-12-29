/** The kinds of file a student can share, in the order the form lists them. */
export const RESOURCE_CATEGORIES = [
  ['NOTE', 'Notes'], ['PYQ', 'Previous-year papers'], ['ASSIGNMENT', 'Assignments'],
  ['LAB', 'Lab files'], ['TUTORIAL', 'Tutorials'], ['BOOK', 'Books'],
  ['CHEAT_SHEET', 'Cheat sheets'], ['OTHER', 'Other'],
];
export const MAX_FILES = 10;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** Same rule as the server: an https Google Drive or Docs address with nothing hidden in it. */
export function isDriveLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && ['drive.google.com', 'docs.google.com'].includes(url.hostname.toLowerCase())
      && !url.username && !url.password && (!url.port || url.port === '443');
  } catch {
    return false;
  }
}

/** What is wrong with each field of the share form; an empty object means it can be sent. */
export function shareFormErrors({ subject, links, files }) {
  const errors = {};
  if (!String(subject ?? '').trim()) errors.subject = 'Enter the subject name or code.';
  if (files.length) {
    const problem = fileProblem(files);
    if (problem) errors.files = problem;
    return errors;
  }
  const seen = new Set();
  links.forEach((link, index) => {
    const url = link.url.trim();
    if (!link.title.trim()) errors[`title-${index}`] = 'Give this resource a title.';
    if (!url) errors[`url-${index}`] = 'Paste the Google Drive link.';
    else if (!isDriveLink(url)) errors[`url-${index}`] = 'Use a link that starts with https://drive.google.com or https://docs.google.com.';
    else if (seen.has(url)) errors[`url-${index}`] = 'This link is already in the list above.';
    seen.add(url);
  });
  return errors;
}

/** Why these files cannot be uploaded, or null. */
export function fileProblem(files) {
  if (files.length > MAX_FILES) return `Choose up to ${MAX_FILES} files at a time.`;
  const wrong = files.find(file => !/\.(pdf|docx?|pptx?)$/i.test(file.name));
  if (wrong) return `${wrong.name} is not a PDF, Word or PowerPoint file.`;
  const empty = files.find(file => file.size < 1);
  if (empty) return `${empty.name} is empty.`;
  const large = files.find(file => file.size > MAX_FILE_BYTES);
  return large ? `${large.name} is larger than 20 MB.` : null;
}

const MESSAGES = {
  DRIVE_UPLOAD_UNAVAILABLE: 'File upload is not available right now. Share a Google Drive link instead.',
  PENDING_LIMIT_REACHED: 'You have 30 files waiting for review. Wait for some to be checked before adding more.',
  UNSUPPORTED_FILE_TYPE: 'That file type is not supported. Use PDF, Word or PowerPoint.',
  INVALID_UPLOAD: 'That file could not be accepted. Check its name and size.',
  INVALID_SUBMISSION: 'Something in the form was not accepted. Check each field and try again.',
  IDEMPOTENCY_KEY_REUSED: 'The form changed while it was being sent. Check it and submit again.',
  RESOURCE_SUBMISSION_FAILED: 'Your links could not be saved just now. Nothing was submitted. Try again in a minute.',
  RESOURCES_UNAVAILABLE: 'Shared resources are unavailable right now. Try again in a minute.',
  RESOURCE_NOT_REPORTABLE: 'That file is no longer listed.',
  CANNOT_REPORT_OWN_RESOURCE: 'This is your own upload. Delete it from Shared by students instead.',
  ALREADY_REPORTED: 'You already reported this file. A moderator will check it.',
  INVALID_REPORT_REASON: 'Describe the problem in 3 to 300 characters.',
  REPORT_FAILED: 'Your report could not be sent just now. Try again in a minute.',
};
/** Plain words for an error code from the sharing routes, or null when it is not one of theirs. */
export const shareMessage = code => (Object.hasOwn(MESSAGES, code) ? MESSAGES[code] : null);
