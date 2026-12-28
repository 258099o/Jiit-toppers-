/**
 * One short-lived, in-memory Classroom request per signed-in layout.
 * Nothing is written to browser storage or a cross-user cache.
 */
export function createClassroomResource(availability, { fetcher = globalThis.fetch, now = Date.now, maxAge = 60_000 } = {}) {
  const initial = { status: availability === 'available' ? 'loading' : availability };
  let snapshot = initial;
  let fetchedAt = -Infinity;
  let pending = null;
  let disconnecting = null;
  let controller = null;
  let generation = 0;
  const listeners = new Set();
  const publish = value => {
    snapshot = value;
    for (const listener of listeners) listener();
  };

  function load(force = false) {
    if (availability !== 'available') return Promise.resolve(snapshot);
    if (disconnecting) return disconnecting;
    if (pending) return pending;
    if (!force && now() - fetchedAt < maxAge) return Promise.resolve(snapshot);
    const current = ++generation;
    const abort = new AbortController();
    controller = abort;
    // Allow for the server's batched Google requests, but never hang indefinitely.
    const timeout = setTimeout(() => abort.abort(), 75_000);
    pending = Promise.resolve().then(async () => {
      let result = { status: 'error' };
      try {
        const response = await fetcher('/api/classroom', { cache: 'no-store', signal: abort.signal });
        if (response.status === 401) result = { status: 'signed-out' };
        else if (response.ok) {
          const body = await response.json();
          if (body?.status === 'ok' && Array.isArray(body.courses) && Array.isArray(body.work) && Array.isArray(body.announcements)) result = body;
          else if (['unconfigured', 'disconnected', 'expired'].includes(body?.status)) result = { status: body.status };
        }
      } catch { /* Network errors, timeouts and invalid JSON are not empty classrooms. */ }
      finally { clearTimeout(timeout); }
      if (current === generation) {
        controller = null;
        pending = null;
        fetchedAt = now();
        publish(result);
      }
      return snapshot;
    });
    if (snapshot.status === 'error') publish({ status: 'loading' });
    return pending;
  }

  function disconnect() {
    if (availability !== 'available') return Promise.resolve(snapshot);
    if (disconnecting) return disconnecting;
    ++generation;
    controller?.abort();
    controller = null;
    pending = null;
    disconnecting = Promise.resolve().then(async () => {
      let result = { status: 'error' };
      try {
        const response = await fetcher('/api/classroom/disconnect', { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15_000) });
        if (response.ok && (await response.json())?.ok === true) result = { status: 'disconnected' };
      } catch { /* A failed disconnect must not be reported as successful. */ }
      fetchedAt = now();
      disconnecting = null;
      publish(result);
      return snapshot;
    });
    publish({ status: 'loading' });
    return disconnecting;
  }

  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initial,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    load,
    disconnect,
  };
}
