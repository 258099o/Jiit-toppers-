/**
 * Joins many placed shapes into one, so the graphics chip is asked once instead
 * of hundreds of times. Plain arrays in and out, so it can be tested without WebGL.
 *
 * @param {Array<{ position: ArrayLike<number>, normal: ArrayLike<number>, index: ArrayLike<number> | null, matrix: ArrayLike<number> }>} parts
 *   matrix: where the shape stands, 16 numbers, column by column
 */
export function mergeShapes(parts) {
  let points = 0;
  let corners = 0;
  for (const { position, index } of parts) {
    points += position.length / 3;
    corners += index ? index.length : position.length / 3;
  }
  const position = new Float32Array(points * 3);
  const normal = new Float32Array(points * 3);
  const index = points > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
  let at = 0;
  let c = 0;
  for (const part of parts) {
    const m = part.matrix;
    // Cofactors: they turn normals rightly under any stretch; the last row of them also gives the determinant.
    const n = [
      m[5] * m[10] - m[6] * m[9], m[6] * m[8] - m[4] * m[10], m[4] * m[9] - m[5] * m[8],
      m[2] * m[9] - m[1] * m[10], m[0] * m[10] - m[2] * m[8], m[1] * m[8] - m[0] * m[9],
      m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4],
    ];
    const flipped = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0;
    const sign = flipped ? -1 : 1;
    const count = part.position.length / 3;
    for (let i = 0; i < count; i += 1) {
      const x = part.position[i * 3];
      const y = part.position[i * 3 + 1];
      const z = part.position[i * 3 + 2];
      const a = part.normal[i * 3];
      const b = part.normal[i * 3 + 1];
      const d = part.normal[i * 3 + 2];
      const o = (at + i) * 3;
      for (let k = 0; k < 3; k += 1) position[o + k] = m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k];
      const nx = (n[0] * a + n[3] * b + n[6] * d) * sign;
      const ny = (n[1] * a + n[4] * b + n[7] * d) * sign;
      const nz = (n[2] * a + n[5] * b + n[8] * d) * sign;
      const len = Math.hypot(nx, ny, nz) || 1;
      normal[o] = nx / len;
      normal[o + 1] = ny / len;
      normal[o + 2] = nz / len;
    }
    const size = part.index ? part.index.length : count;
    for (let i = 0; i < size; i += 3) {
      // A mirrored shape is inside out unless its triangles are wound the other way.
      for (const k of flipped ? [0, 2, 1] : [0, 1, 2]) {
        index[c] = at + (part.index ? part.index[i + k] : i + k);
        c += 1;
      }
    }
    at += count;
  }
  return { position, normal, index };
}
