/** Flatten the reply tree in the supplied root/sibling order, keeping children
 * beside their parents. Missing parents (deleted or outside the page) become roots.
 * Keep the indentation bounded on phones, without limiting conversation depth. */
export function flattenReplies(replies) {
  const byId = new Map(replies.map(reply => [reply.id, reply]));
  const children = new Map();
  const roots = [];
  for (const reply of replies) {
    if (!reply.parentId || !byId.has(reply.parentId) || reply.parentId === reply.id) roots.push(reply);
    else {
      const list = children.get(reply.parentId) ?? [];
      list.push(reply);
      children.set(reply.parentId, list);
    }
  }
  const result = [];
  const seen = new Set();
  function visit(reply, depth) {
    if (seen.has(reply.id)) return;
    seen.add(reply.id);
    result.push({ reply, depth: Math.min(depth, 3) });
    for (const child of children.get(reply.id) ?? []) visit(child, depth + 1);
  }
  for (const root of roots) visit(root, 0);
  // Older/malformed records must not disappear even if they form a cycle.
  for (const reply of replies) visit(reply, 0);
  return result;
}
