/** Consistent, ASCII-safe filename for both browser downloads and shared PDFs. */
export function masterPdfFilename(entry: { campus: string; programme: string; semester: number | null; batch: string }) {
  return `JIIT-Even-2027-Sector-${entry.campus}-${entry.programme}-Sem-${entry.semester ?? 'unspecified'}-${entry.batch}.pdf`.replace(/[^\w.-]+/g, '-');
}
