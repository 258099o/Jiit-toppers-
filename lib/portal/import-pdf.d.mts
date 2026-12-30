export declare const MAX_PDF_BYTES: number;
export declare const MAX_PDF_PAGES: number;
export type PdfPiece = { page: number; x: number; y: number; width: number; height: number; text: string };
export declare function pdfToText(items: PdfPiece[]): string;
export declare function readPortalPdf(pdfjs: unknown, bytes: Uint8Array): Promise<
  { ok: true; text: string } | { ok: false; reason: 'too-long' | 'not-pdf' | 'scanned' | 'locked'; message: string; next: string }
>;
