import { isStudyFile } from './drive-api.mjs';

export const MAX_DEPTH = 12;
export const MAX_FOLDERS = 5000;

/** Where a new sync begins. */
export const startCursor = folderId => ({ queue: [{ id: folderId, path: [] }], seen: [folderId], files: 0 });

/**
 * Walks a folder tree a few folders at a time until it is finished or time
 * runs out. `save` gets each batch of files before the position moves on, so
 * a stopped sync repeats at most one step and never skips a file.
 */
export async function crawl(cursor, { list, save, checkpoint, deadline, now = Date.now, parallel = 4 }) {
  let state = cursor;
  while (state.queue.length && now() < deadline) {
    const step = state.queue.slice(0, parallel);
    const pages = await Promise.all(step.map(async at => ({ at, page: await list(at.id, at.pageToken ?? null) })));
    const seen = new Set(state.seen);
    const more = [];
    const files = [];
    for (const { at, page } of pages) {
      if (page.next) more.push({ ...at, pageToken: page.next });
      for (const entry of page.entries) {
        if (entry.folder) {
          // A shortcut can point back up the tree; each folder is read once.
          if (seen.has(entry.id) || at.path.length >= MAX_DEPTH || seen.size >= MAX_FOLDERS) continue;
          seen.add(entry.id);
          more.push({ id: entry.id, path: [...at.path, entry.name] });
        } else if (isStudyFile(entry) && entry.canDownload) files.push({ ...entry, path: at.path });
      }
    }
    if (files.length) await save(files);
    state = { queue: [...state.queue.slice(step.length), ...more], seen: [...seen], files: state.files + files.length };
    await checkpoint(state);
  }
  return { done: state.queue.length === 0, cursor: state };
}
