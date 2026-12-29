const CONTENT = { announcements: 'an announcement', events: 'an event', clubs: 'a club', opportunities: 'an opportunity', exams: 'an exam' };

const ACTIONS = {
  ROLE_CHANGED: 'changed a role',
  CABIN_APPROVED: 'approved a teacher’s cabin',
  CABIN_REJECTED: 'turned down a teacher’s cabin',
  EXPERIENCE_APPROVED: 'approved a placement experience',
  EXPERIENCE_REJECTED: 'turned down a placement experience',
  EXPERIENCE_DELETED: 'deleted a placement experience',
  CONTENT_HIDDEN: 'hid a community post',
  CONTENT_RESTORED: 'brought back a community post',
  DISCUSSION_DELETED: 'deleted a discussion',
  REPLY_DELETED: 'deleted a reply',
  REPORT_RESOLVED: 'closed a report',
  DRIVE_CONNECTED: 'connected a Google Drive account',
  DRIVE_DISCONNECTED: 'disconnected a Google Drive account',
  DRIVE_FOLDER_ADDED: 'added a Drive folder',
  DRIVE_FOLDER_REMOVED: 'removed a Drive folder',
  DRIVE_FILES_UPDATED: 'corrected Drive files',
  MESS_MENU_CREATED: 'added a mess menu',
  MESS_MENU_UPDATED: 'changed a mess menu',
};

/** An audit record as the end of a sentence that starts with who did it. */
export function describeAction({ action, entityType, metadata }) {
  if (action === 'ROLE_CHANGED' && metadata && typeof metadata === 'object' && metadata.to) {
    return `changed a role from ${String(metadata.from).toLowerCase()} to ${String(metadata.to).toLowerCase()}`;
  }
  const done = { CONTENT_CREATED: 'published', CONTENT_UPDATED: 'changed', CONTENT_DELETED: 'deleted' }[action];
  if (done && CONTENT[entityType]) return `${done} ${CONTENT[entityType]}`;
  if (ACTIONS[action]) return ACTIONS[action];
  const hackathon = /^HACKATHON_ADMIN_(APPROVE|REJECT|DELETE)/.exec(action);
  if (hackathon) return `${{ APPROVE: 'approved', REJECT: 'turned down', DELETE: 'deleted' }[hackathon[1]]} a hackathon`;
  if (action.startsWith('HACKATHON_REQUEST_')) return 'sent in a hackathon';
  // A new kind of record still reads as words.
  return action.toLowerCase().replace(/[._]+/g, ' ');
}
