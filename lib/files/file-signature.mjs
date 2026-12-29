/** How much of a file is needed to recognise it. A PDF may have a little junk before its header. */
export const SIGNATURE_BYTES = 1024;

const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d];
const ZIP = [0x50, 0x4b, 0x03, 0x04];
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

const markAt = (bytes, mark, at) => mark.every((value, index) => bytes[at + index] === value);
const startsWith = mark => bytes => markAt(bytes, mark, 0);
const hasPdfHeader = bytes => {
  for (let at = 0; at + PDF.length <= Math.min(bytes.length, SIGNATURE_BYTES); at += 1) if (markAt(bytes, PDF, at)) return true;
  return false;
};

const CHECKS = {
  'application/pdf': hasPdfHeader,
  'application/msword': startsWith(OLE),
  'application/vnd.ms-powerpoint': startsWith(OLE),
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': startsWith(ZIP),
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': startsWith(ZIP),
};

/**
 * The first bytes of a response, then hangs up. A server may ignore a Range header and send
 * the whole file, which must not be read into memory.
 */
export async function readStart(response) {
  const start = new Uint8Array(SIGNATURE_BYTES);
  const reader = response.body?.getReader();
  let length = 0;
  while (reader && length < SIGNATURE_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    const part = value.subarray(0, SIGNATURE_BYTES - length);
    start.set(part, length);
    length += part.length;
  }
  await reader?.cancel();
  return start.subarray(0, length);
}

/**
 * Whether a file begins the way its type says it should, so a program or web page
 * renamed to .pdf is refused. It does not look for viruses, and cannot tell one
 * Office format from another in the same family.
 */
export function startsLikeType(bytes, mime) {
  return Object.hasOwn(CHECKS, mime) && CHECKS[mime](bytes);
}
