/** A small real PDF with each [x, y, text] printed in Helvetica 10: made-up portal reports for the import tests. */
export function makePdf(pages) {
  const objects = [];
  const add = body => objects.push(body);
  const escape = text => text.replace(/[\\()]/g, '\\$&');
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, at) => `${4 + at * 2} 0 R`).join(' ')}] >>`);
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  pages.forEach((page, at) => {
    const content = page.map(([x, y, text]) => `BT /F1 10 Tf 1 0 0 1 ${x} ${y} Tm (${escape(text)}) Tj ET`).join('\n');
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + at * 2} 0 R >>`);
    add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, at) => { const start = out.length; out += `${at + 1} 0 obj\n${body}\nendobj\n`; return start; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(start => `${String(start).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(out, 'latin1'));
}

/** "Subject Marks, event wise", as the protocol names its fields. Synthetic. */
export const MARKS_PAGE = [
  [40, 800, 'Subject Marks (Event Wise)'], [40, 785, 'Enrollment No: 99250121001'], [300, 785, 'Semester: 2026ODDSEM'],
  // "Marks" printed over "Obtained", as narrow report columns do.
  [40, 750, 'Sr No'], [90, 750, 'Subject'], [330, 750, 'Exam Event'], [420, 756, 'Marks'], [420, 744, 'Obtained'], [500, 750, 'Full Marks'],
  [40, 725, '1'], [90, 725, 'DATA STRUCTURES(15B11CI311)'], [330, 725, 'T1'], [420, 725, '14.5'], [500, 725, '20'],
  // A long name that carries on underneath, and a mark not entered yet.
  [40, 705, '2'], [90, 705, 'PROBABILITY AND RANDOM'], [330, 705, 'T1'], [500, 705, '20'],
  [90, 693, 'PROCESSES(15B11MA301)'],
  [40, 670, '3'], [90, 670, 'PHYSICS(15B11PH111)'], [330, 670, 'T1'], [420, 670, '18'], [500, 670, '20'],
];
