/**
 * How far down the page the reader is, from 0 to 1, for the fort's camera.
 * With chapters (the landing page), each chapter's top lines up with one stop
 * on the camera path, however tall the chapters are.
 *
 * @param {{ scrollY: number, viewHeight: number, pageHeight: number, chapterTops?: number[] }} page
 */
export function pageProgress({ scrollY, viewHeight, pageHeight, chapterTops = [] }) {
  if (chapterTops.length >= 2) {
    const y = scrollY + viewHeight * 0.25;
    let index = 0;
    while (index < chapterTops.length - 2 && y >= chapterTops[index + 1]) index += 1;
    const span = Math.max(1, chapterTops[index + 1] - chapterTops[index]);
    const part = Math.min(1, Math.max(0, (y - chapterTops[index]) / span));
    return Math.min(1, (index + part) / (chapterTops.length - 1));
  }
  const max = pageHeight - viewHeight;
  return max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
}
