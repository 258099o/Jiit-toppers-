import * as THREE from 'three';

/**
 * Surface textures for the fort, painted in code (no downloaded images):
 * dressed sandstone blocks, stratified cliff rock, rippled sand and the lime
 * plaster of the blue city. Every texture tiles seamlessly.
 */

export function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable value noise: coordinates wrap every `period` cells. */
function makeNoise(seed: number) {
  const N = 256;
  const rand = prng(seed);
  const grid = new Float32Array(N * N);
  for (let i = 0; i < grid.length; i += 1) grid[i] = rand();
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number, period: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = smooth(x - xi);
    const v = smooth(y - yi);
    const g = (i: number, j: number) => grid[(((j % period) + period) % period) * N + (((i % period) + period) % period)];
    const a = g(xi, yi);
    const b = g(xi + 1, yi);
    const c = g(xi, yi + 1);
    const d = g(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

/** Fractal noise over a texture of `size` px, tiling, in [0, 1]. */
function makeFbm(seed: number, size: number) {
  const noise = makeNoise(seed);
  return (x: number, y: number, base: number, octaves = 4) => {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let period = base;
    for (let o = 0; o < octaves; o += 1) {
      sum += noise((x / size) * period, (y / size) * period, period) * amp;
      norm += amp;
      amp *= 0.5;
      period *= 2;
    }
    return sum / norm;
  };
}

const hex = (value: string) => {
  const n = parseInt(value.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

/** A canvas that also works in a worker, where there is no document. */
function blankCanvas(size: number) {
  const canvas = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(size, size);
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error('2D canvas unavailable');
  return { canvas, ctx };
}

export type Painter = ReturnType<typeof createPainter>;

/**
 * Collects the pictures one fort needs and paints them in short slices, giving
 * the thread a turn in between: all of them in one go would hold it for seconds
 * on a slow laptop. A texture is blank until `paint` has reached it.
 */
export function createPainter(maxAnisotropy: number) {
  /** Each paints one row and says whether more remain. */
  const jobs: Array<() => boolean> = [];
  const textures: THREE.Texture[] = [];
  return {
    add(size: number, pixel: (x: number, y: number) => number[]) {
      const { canvas, ctx } = blankCanvas(size);
      const image = ctx.createImageData(size, size);
      const texture = new THREE.CanvasTexture(canvas);
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, maxAnisotropy);
      texture.generateMipmaps = true;
      let y = 0;
      jobs.push(() => {
        for (let x = 0; x < size; x += 1) {
          const [r, g, b] = pixel(x, y);
          const i = (y * size + x) * 4;
          image.data[i] = Math.max(0, Math.min(255, r));
          image.data[i + 1] = Math.max(0, Math.min(255, g));
          image.data[i + 2] = Math.max(0, Math.min(255, b));
          image.data[i + 3] = 255;
        }
        y += 1;
        if (y < size) return true;
        ctx.putImageData(image, 0, 0);
        texture.needsUpdate = true;
        return false;
      });
      textures.push(texture);
      return texture;
    },
    async paint(sliceMs: number, pause: () => Promise<void>, cancelled: () => boolean) {
      for (const paintRow of jobs.splice(0)) {
        let more = true;
        while (more) {
          const until = performance.now() + sliceMs;
          while (more && performance.now() < until) more = paintRow();
          await pause();
          if (cancelled()) return;
        }
      }
    },
    dispose() {
      jobs.length = 0;
      textures.forEach(texture => texture.dispose());
    },
  };
}

/**
 * Coursed rubble masonry, as on real castles: rough stones of uneven size laid
 * in rows of varying height, each stone its own shade of grey, buff or brown,
 * deep shadowed mortar joints, lichen patches and rain-washed grime. Spans 4 m.
 */
export function sandstoneTexture(painter: Painter, size = 512) {
  const fbm = makeFbm(11, size);
  const grain = makeFbm(12, size);
  const rand = prng(13);
  // Course heights vary: 5 to 9 % of the tile each (20 to 36 cm on a 4 m tile).
  const rows: Array<{ top: number; h: number; edges: number[]; tone: number[][] }> = [];
  // Seen from a distance the stones differ only a little: a weathered grey-buff, not a mosaic.
  const tones = ['#b0aca4', '#aaa69e', '#b3ada2', '#a7a5a0', '#aea89e', '#a9a8a5', '#b4afa6', '#a39f98'].map(hex);
  let top = 0;
  while (top < size) {
    let h = Math.round(size * (0.05 + rand() * 0.04));
    if (size - top - h < size * 0.05) h = size - top;
    const edges: number[] = [];
    const tone: number[][] = [];
    let x = Math.floor(rand() * 40);
    const start = x;
    while (x < start + size) {
      edges.push(x % size);
      tone.push(tones[Math.floor(rand() * tones.length)].map(v => v * (0.95 + rand() * 0.08)));
      x += Math.round(h * (0.9 + rand() * 1.6));
    }
    const order = edges.map((e, i) => ({ e, t: tone[i] })).sort((m, n) => m.e - n.e);
    rows.push({ top, h, edges: order.map(o => o.e), tone: order.map(o => o.t) });
    top += h;
  }
  const mortar = hex('#77736b');
  const lichen = hex('#8f9168');
  const moss = hex('#5d6a45');
  const grime = hex('#5a5650');
  return painter.add(size, (x, y) => {
    // Wobble the joints so the stones read as rough-cut, not sawn.
    const wob = (fbm(x, y, 12, 2) - 0.5) * 6;
    const yy = Math.min(size - 1, Math.max(0, y + wob));
    let r = 0;
    while (r < rows.length - 1 && yy >= rows[r + 1].top) r += 1;
    const row = rows[r];
    const xx = x + (grain(x, y, 10, 2) - 0.5) * 6;
    let k = row.edges.length - 1;
    let gap = size;
    for (let i = 0; i < row.edges.length; i += 1) {
      const d = Math.min(Math.abs(xx - row.edges[i]), size - Math.abs(xx - row.edges[i]));
      if (d < gap) gap = d;
      if (xx >= row.edges[i]) k = i;
    }
    const inRow = yy - row.top;
    const edgeDist = Math.min(gap, inRow, row.h - inRow);
    const n = fbm(x, y, 4);
    const g = grain(x, y, 64, 3); // periods up to 256: the noise grid's size
    if (edgeDist < 1.6) return mortar.map(v => v * (0.85 + g * 0.25));
    // Each stone: its own tone, pitted grain, darker towards its joints and lower edge.
    let color = row.tone[k].map(v => v * (0.9 + g * 0.16));
    const ao = Math.min(1, 0.84 + (edgeDist / 7) * 0.16) * (inRow > row.h * 0.75 ? 0.96 : 1);
    color = color.map(v => v * ao);
    // Lichen and moss in patches; grime streaks running down.
    const l = fbm(x * 1.3 + 400, y * 1.3, 5);
    if (l > 0.68) color = mix(color, l > 0.76 ? moss : lichen, Math.min(0.35, (l - 0.68) * 2));
    const streak = fbm(x * 0.9, y * 0.05, 20, 2);
    if (streak > 0.58) color = mix(color, grime, (streak - 0.58) * 1.1);
    return color.map(v => v * (0.94 + n * 0.12));
  });
}

/**
 * Roof covering in courses: slates or clay tiles laid in overlapping rows with
 * staggered joints, each a slightly different shade, with lichen and soot.
 * Neutral grey so the instance colour gives slate, tile or thatch. Spans 3 m.
 */
export function roofTexture(painter: Painter, size = 256) {
  const fbm = makeFbm(61, size);
  const rand = prng(62);
  const rows = 14;
  const rowH = size / rows;
  const shades = Array.from({ length: rows * 12 }, () => 0.84 + rand() * 0.22);
  return painter.add(size, (x, y) => {
    const r = Math.floor(y / rowH);
    const w = rowH * 1.3;
    const offset = r % 2 ? w / 2 : 0;
    const c = Math.floor((x + offset) / w);
    const inX = (x + offset) % w;
    const inY = y - r * rowH;
    // The lower edge of each course throws a shadow onto the one below.
    const shadow = inY > rowH * 0.82 ? 0.55 : inY < rowH * 0.12 ? 0.86 : 1;
    const joint = inX < 1.2 ? 0.62 : 1;
    const n = fbm(x, y, 5);
    const base = 178 * shades[(r * 12 + c) % shades.length] * shadow * joint * (0.9 + n * 0.18);
    const l = fbm(x + 200, y, 4);
    return l > 0.7 ? [base * 1.0, base * 1.02, base * 0.82] : [base, base, base * 1.02];
  });
}

/** Stratified cliff rock with cracks. Spans 12 m. */
export function rockTexture(painter: Painter, size = 512) {
  const fbm = makeFbm(21, size);
  const crack = makeFbm(22, size);
  const light = hex('#8f8b84');
  const dark = hex('#57544f');
  return painter.add(size, (x, y) => {
    const warp = fbm(x, y, 3) * 60;
    const band = 0.5 + 0.5 * Math.sin(((y + warp) / size) * Math.PI * 2 * 9);
    const n = fbm(x, y, 8);
    let color = mix(dark, light, band * 0.55 + n * 0.45);
    const c = crack(x, y, 6, 3);
    if (Math.abs(c - 0.5) < 0.012) color = color.map(v => v * 0.62);
    return color.map(v => v * (0.9 + fbm(x, y, 64, 2) * 0.2));
  });
}

/** Wind-rippled desert sand. Spans 20 m. */
export function sandTexture(painter: Painter, size = 512) {
  const fbm = makeFbm(31, size);
  const base = hex('#a3a08f');
  const lightC = hex('#bdb9a6');
  return painter.add(size, (x, y) => {
    const warp = fbm(x, y, 3) * 50;
    const ripple = 0.5 + 0.5 * Math.sin(((x + y * 0.3 + warp) / size) * Math.PI * 2 * 24);
    const n = fbm(x, y, 6);
    const color = mix(base, lightC, n * 0.7 + ripple * 0.18);
    return color.map(v => v * (0.93 + fbm(x, y, 128, 2) * 0.14));
  });
}

/**
 * Lime-washed plaster facade (near white, tinted per house). Spans 4 m, one storey.
 * Windows, frames and doors are real geometry (life.ts), so the texture carries
 * only weathering: patchy wash, rain streaks running down from each floor ledge,
 * and grime splashed up at the foot.
 */
export function facadeTexture(painter: Painter, size = 512) {
  const fbm = makeFbm(41, size);
  const streaks = makeFbm(42, size);
  const white = hex('#f2f0ea');
  const stain = hex('#bdb6a6');
  const grime = hex('#9d9282');
  return painter.add(size, (x, y) => {
    const n = fbm(x, y, 5);
    let color = mix(stain, white, Math.min(1, 0.4 + n * 0.85));
    // Rain streaks: thin vertical runs that fade as they fall from the ledge above.
    const run = streaks(x * 1, y * 0.06, 10, 2);
    const fall = Math.max(0, 1 - y / (size * 0.55));
    if (run > 0.62) color = mix(color, grime, (run - 0.62) * 1.6 * fall);
    // Patches where the wash has worn thin.
    const worn = streaks(x, y, 3, 2);
    if (worn > 0.72) color = mix(color, stain, (worn - 0.72) * 2.2);
    const foot = y > size * 0.88 ? 1 - ((y - size * 0.88) / (size * 0.12)) * 0.12 : 1;
    return color.map(v => v * foot * (0.95 + fbm(x, y, 96, 2) * 0.1));
  });
}

/** Plain plaster for roofs and domes. Spans 4 m. */
export function plasterTexture(painter: Painter, size = 256) {
  const fbm = makeFbm(51, size);
  const white = hex('#f4efe4');
  const stain = hex('#c9bfa9');
  return painter.add(size, (x, y) => mix(stain, white, Math.min(1, 0.3 + fbm(x, y, 4) * 0.95)));
}

/** Soft round puff for smoke and glow sprites. */
export function puffTexture() {
  const size = 64;
  const { canvas, ctx } = blankCanvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Projects a material's texture from world space along x, y and z
 * (triplanar mapping), so stretched boxes keep true-scale stone blocks.
 * `top` replaces the map on upward-facing surfaces (roofs).
 */
/**
 * shadeBelow: darken vertical faces near the ground (the city floor at 0 and
 * the fort's plateau at this height), the soft contact shadow where walls meet
 * the ground. It keeps buildings from looking pasted on.
 */
export function triplanar(material: THREE.MeshStandardMaterial, metresPerTile: number, top?: THREE.Texture, shadeBelow?: number) {
  material.onBeforeCompile = shader => {
    shader.uniforms.triScale = { value: 1 / metresPerTile };
    shader.uniforms.aoTop = { value: shadeBelow ?? -1 };
    shader.uniforms.topMap = { value: top ?? material.map };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriNormal;')
      .replace(
        '#include <fog_vertex>',
        [
          '#include <fog_vertex>',
          'vec4 triP = vec4(transformed, 1.0);',
          'vec3 triN = objectNormal;',
          '#ifdef USE_INSTANCING',
          '  triP = instanceMatrix * triP;',
          '  triN = mat3(instanceMatrix) * triN;',
          '#endif',
          'vTriPos = (modelMatrix * triP).xyz;',
          'vTriNormal = normalize(mat3(modelMatrix) * triN);',
        ].join('\n'),
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float triScale;\nuniform float aoTop;\nuniform sampler2D topMap;\nvarying vec3 vTriPos;\nvarying vec3 vTriNormal;')
      .replace(
        '#include <map_fragment>',
        [
          '#ifdef USE_MAP',
          '  vec3 triW = pow(abs(normalize(vTriNormal)), vec3(6.0));',
          '  triW /= (triW.x + triW.y + triW.z);',
          '  vec4 triX = texture2D(map, vec2(vTriPos.z, -vTriPos.y) * triScale);',
          '  vec4 triZ = texture2D(map, vec2(vTriPos.x, -vTriPos.y) * triScale);',
          '  vec4 triY = texture2D(topMap, vTriPos.xz * triScale);',
          '  diffuseColor *= triX * triW.x + triY * triW.y + triZ * triW.z;',
          '  if (aoTop >= 0.0) {',
          '    bool onPlateau = (vTriPos.x / 64.0) * (vTriPos.x / 64.0) + ((vTriPos.z + 8.0) / 54.0) * ((vTriPos.z + 8.0) / 54.0) < 1.3;',
          '    float gy = (onPlateau && vTriPos.y > aoTop - 0.6) ? vTriPos.y - aoTop : vTriPos.y;',
          '    float ao = mix(0.58, 1.0, smoothstep(0.0, 2.6, gy));',
          '    diffuseColor.rgb *= mix(ao, 1.0, triW.y);',
          '  }',
          '#endif',
        ].join('\n'),
      );
  };
  material.customProgramCacheKey = () => `triplanar-${metresPerTile}-${top ? top.uuid : 'same'}-${shadeBelow ?? 'flat'}`;
  return material;
}
