/**
 * Holds calls for something that is still being built. While nobody is in, only
 * the latest call of each kind is kept (every call sets a whole state, so older
 * ones no longer matter); they are delivered in order on arrival, and calls
 * after that go straight through. Once closed, nothing is delivered.
 */
export function createMailbox() {
  /** @type {Map<string, unknown[]>} */
  const waiting = new Map();
  let target = null;
  let closed = false;
  return {
    send(name, ...args) {
      if (closed) return;
      if (target) { target[name](...args); return; }
      waiting.delete(name);
      waiting.set(name, args);
    },
    open(to) {
      if (closed) return;
      target = to;
      for (const [name, args] of waiting) to[name](...args);
      waiting.clear();
    },
    close() {
      closed = true;
      target = null;
      waiting.clear();
    },
  };
}
