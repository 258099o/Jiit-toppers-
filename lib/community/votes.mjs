/**
 * Helpful votes on replies share the table that holds helpful votes on files.
 * The prefix keeps the two apart; no file id starts with it.
 */
const PREFIX = 'r_';

export const replyVoteId = replyId => `${PREFIX}${replyId}`;
export const replyIdOf = itemId => (itemId.startsWith(PREFIX) ? itemId.slice(PREFIX.length) : null);

/** The accepted answer first, then (in a question) the most helpful, then the oldest. */
export function orderReplies(replies, { acceptedId = null, byHelpful = false } = {}) {
  return [...replies].sort((a, b) =>
    Number(b.id === acceptedId) - Number(a.id === acceptedId)
    || (byHelpful ? (b.helpful ?? 0) - (a.helpful ?? 0) : 0)
    || new Date(a.createdAt) - new Date(b.createdAt));
}

/** The start of a post as one line, for link previews and search results. */
export function excerpt(body, max = 155) {
  const text = String(body ?? '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
