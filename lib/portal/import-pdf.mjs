import { headerOf } from './import-text.mjs';

/**
 * Turns the text pieces of a PDF into the lines of cells import-text.mjs
 * reads. A PDF only says where each piece of text sits, so once the heading
 * row is found, every later piece goes under the heading it sits below. A
 * blank cell then stays blank instead of pulling its neighbours sideways.
 */

export const MAX_PDF_BYTES = 5 * 1024 * 1024;
export const MAX_PDF_PAGES = 20;

/** Pieces → lines, top to bottom, each a list of cells with their left and right edges. */
function linesOf(items) {
  const pieces = items.filter(item => item.text.trim()).sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
  const lines = [];
  for (const piece of pieces) {
    const line = lines.at(-1);
    if (line && line.page === piece.page && Math.abs(line.y - piece.y) <= piece.height * 0.4) line.pieces.push(piece);
    else lines.push({ page: piece.page, y: piece.y, height: piece.height, pieces: [piece] });
  }
  return lines.map(line => {
    const cells = [];
    for (const piece of line.pieces.sort((a, b) => a.x - b.x)) {
      const cell = cells.at(-1);
      // Words of one cell sit about a space apart; columns sit further.
      if (cell && piece.x - cell.right < piece.height * 0.75) {
        cell.text += (piece.x - cell.right > piece.height * 0.12 ? ' ' : '') + piece.text.trim();
        cell.right = Math.max(cell.right, piece.x + piece.width);
      } else cells.push({ text: piece.text.trim(), left: piece.x, right: piece.x + piece.width });
    }
    return { ...line, cells };
  });
}

/** Puts each cell under the column it overlaps most, else the nearest. */
function place(cells, columns) {
  const row = columns.map(() => []);
  for (const cell of cells) {
    let best = 0;
    let bestScore = -Infinity;
    columns.forEach((column, at) => {
      const overlap = Math.min(cell.right, column.right) - Math.max(cell.left, column.left);
      if (overlap > bestScore) { bestScore = overlap; best = at; }
    });
    row[best].push(cell.text);
  }
  return row.map(parts => parts.join(' '));
}

/** A heading printed on two lines ("Marks" over "Obtained") becomes one. */
function merged(top, bottom) {
  const [wide, narrow] = top.length >= bottom.length ? [top, bottom] : [bottom, top];
  const cells = wide.map(cell => ({ ...cell }));
  for (const cell of narrow) {
    const under = cells.find(other => Math.min(cell.right, other.right) - Math.max(cell.left, other.left) > 0);
    if (!under) { cells.push({ ...cell }); continue; }
    under.text = wide === top ? `${under.text} ${cell.text}` : `${cell.text} ${under.text}`;
    under.left = Math.min(under.left, cell.left);
    under.right = Math.max(under.right, cell.right);
  }
  return cells.sort((a, b) => a.left - b.left);
}

/** @param {{ page: number, x: number, y: number, width: number, height: number, text: string }[]} items */
export function pdfToText(items) {
  const lines = linesOf(items);
  const out = [];
  let columns = null;
  let subject = -1;
  let previous = null;
  for (let at = 0; at < lines.length; at += 1) {
    const line = lines[at];
    const next = lines[at + 1];
    let heading = line.cells;
    let found = headerOf(heading.map(cell => cell.text));
    if (next?.page === line.page && line.y - next.y < line.height * 2) {
      const both = merged(line.cells, next.cells);
      const twoLine = headerOf(both.map(cell => cell.text));
      const known = header => header?.columns.filter(Boolean).length ?? 0;
      if (known(twoLine) > known(found)) { found = twoLine; heading = both; at += 1; }
    }
    if (found) {
      columns = heading;
      subject = found.columns.indexOf('subject');
      previous = null;
      out.push(heading.map(cell => cell.text));
      continue;
    }
    if (!columns) { out.push(line.cells.map(cell => cell.text)); continue; }
    const row = place(line.cells, columns);
    const filled = row.filter(Boolean).length;
    // A long subject name carries on under itself.
    if (previous && filled === 1 && subject >= 0 && row[subject] && previous.page === line.page && previous.y - line.y < line.height * 1.8) {
      previous.row[subject] += ` ${row[subject]}`;
      previous.y = line.y;
      continue;
    }
    if (filled > 1) previous = { row, page: line.page, y: line.y };
    out.push(row);
  }
  return out.map(cells => cells.join('\t')).join('\n');
}

const no = (reason, message, next) => ({ ok: false, reason, message, next });

/**
 * Reads a PDF's text with pdf.js (`pdfjs` is passed in so it loads only when a
 * PDF is chosen). Returns { ok, text } or a refusal like parsePortalText's.
 */
export async function readPortalPdf(pdfjs, bytes) {
  if (bytes.length > MAX_PDF_BYTES) return no('too-long', 'That PDF is larger than 5 MB.', 'Choose the marks or attendance PDF you downloaded from the JIIT portal.');
  if (!new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).includes('%PDF-')) return no('not-pdf', 'That file is not a PDF.', 'Choose the PDF you downloaded from the JIIT portal, or paste the page’s text instead.');
  const task = pdfjs.getDocument({ data: bytes, stopAtErrors: true, verbosity: 0 });
  try {
    const file = await task.promise;
    if (file.numPages > MAX_PDF_PAGES) return no('too-long', 'That PDF has more pages than a portal report.', 'Choose the marks or attendance PDF you downloaded from the JIIT portal.');
    const items = [];
    for (let page = 1; page <= file.numPages; page += 1) {
      const content = await (await file.getPage(page)).getTextContent();
      for (const item of content.items) {
        if (typeof item.str !== 'string') continue;
        items.push({ page, text: item.str, x: item.transform[4], y: item.transform[5], width: item.width, height: item.height || Math.abs(item.transform[3]) || 10 });
      }
    }
    if (!items.some(item => item.text.trim())) return no('scanned', 'That PDF is a picture, with no text to read.', 'Use the PDF exactly as the portal gives it, or paste the page’s text instead.');
    return { ok: true, text: pdfToText(items) };
  } catch (error) {
    return error?.name === 'PasswordException'
      ? no('locked', 'That PDF needs a password.', 'Open it, save a copy without the password, and choose that. JIIT Toppers never asks for a password.')
      : no('not-pdf', 'That PDF could not be opened.', 'Download it from the portal again, or paste the page’s text instead.');
  } finally {
    await task.destroy();
  }
}
