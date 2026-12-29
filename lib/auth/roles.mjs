/** What each account may do. Every level includes the ones before it. Checked on the server. */
export const ROLES = /** @type {const} */ (['STUDENT', 'CONTRIBUTOR', 'MODERATOR', 'ADMIN']);

export const ROLE_INFO = {
  STUDENT: { label: 'Student', can: 'Shares files for review, posts in the community' },
  CONTRIBUTOR: { label: 'Contributor', can: 'Shared links are listed at once, without review' },
  MODERATOR: { label: 'Moderator', can: 'Reviews files, reports, cabins and the mess menu' },
  ADMIN: { label: 'Admin', can: 'Publishes campus content, connects Drive, sets roles' },
};

const rank = role => ROLES.indexOf(role);

/** @param {string} role @param {string} least */
export const atLeast = (role, least) => rank(role) >= 0 && rank(role) >= rank(least);

/**
 * Why a role change is refused, or null when it may go ahead. Nobody changes
 * their own role, so there is always an admin left to undo a mistake.
 */
export function roleChangeProblem(actor, target, role) {
  if (actor.role !== 'ADMIN') return 'FORBIDDEN';
  if (rank(role) < 0) return 'INVALID_ROLE';
  if (actor.id === target.id) return 'OWN_ROLE';
  return null;
}
