export type BoundedTextResult =
  | { ok: true; value: string }
  | { ok: false; reason: 'INVALID_BODY' | 'TOO_LARGE' };

export function readTextBounded(
  request: Request,
  maxBytes: number,
): Promise<BoundedTextResult>;
