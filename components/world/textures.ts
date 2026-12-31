import * as THREE from 'three';
import { MAX_SLOPE, slopesFrom } from '@/lib/world/relief.mjs';
import type { AirUniforms } from './atmosphere';

/**
 * Surface textures for the fort, painted in code (no downloaded images):
 * dressed sandstone blocks, stratified cliff rock, rippled sand and the lime
 * plaster of the blue city. Every texture tiles seamlessly.
 *
 * Alpha holds the height of the surface (0 deep in a joint, 1 proud), which the
 * triplanar shader turns into relief and shine without reading another picture.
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
    // Whole numbers proper, whose remainders are quick.
    const xi = Math.floor(x) | 0;
    const yi = Math.floor(y) | 0;
    const u = smooth(x - xi);
    const v = smooth(y - yi);
    // Called millions of times while the fort is built, so the wrapping is done once per axis.
    const left = ((xi % period) + period) % period;
    const right = left + 1 === period ? 0 : left + 1;
    const top = ((yi % period) + period) % period;
    const low = (top + 1 === period ? 0 : top + 1) * N;
    const a = grid[top * N + left];
    const b = grid[top * N + right];
    const c = grid[low + left];
    const d = grid[low + right];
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
const mix = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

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
    /** pixel: red, green and blue from 0 to 255, then the height from 0 to 1. */
    add(size: number, pixel: (x: number, y: number) => number[]) {
      // Not a canvas, which would blend the colours with the height in alpha.
      const image = new Uint8ClampedArray(size * size * 4);
      const texture = new THREE.DataTexture(image, size, size, THREE.RGBAFormat);
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, maxAnisotropy);
      texture.generateMipmaps = true;
      let y = 0;
      jobs.push(() => {
        for (let x = 0; x < size; x += 1) {
          const [r, g, b, height] = pixel(x, y);
          // The first row is the top of the picture, which is the last one in a texture.
          const i = ((size - 1 - y) * size + x) * 4;
          image[i] = r;
          image[i + 1] = g;
          image[i + 2] = b;
          image[i + 3] = height * 255;
        }
        y += 1;
        if (y < size) return true;
        texture.needsUpdate = true;
        return false;
      });
      textures.push(texture);
      return texture;
    },
    /** The normal map of a picture added before, made from its heights as soon as it is painted. */
    slopesOf(picture: THREE.DataTexture) {
      const { data, width: size } = picture.image as { data: Uint8ClampedArray; width: number };
      const slopes = new Uint8Array(size * size * 2).fill(128);
      const texture = new THREE.DataTexture(slopes, size, size, THREE.RGFormat);
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = Math.min(4, maxAnisotropy);
      texture.generateMipmaps = true;
      jobs.push(() => {
        slopesFrom(data, size, slopes);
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
    if (edgeDist < 1.6) return [...mortar.map(v => v * (0.85 + g * 0.25)), 0.12 + g * 0.1];
    // Each stone: its own tone, pitted grain, darker towards its joints and lower edge.
    let color = row.tone[k].map(v => v * (0.9 + g * 0.16));
    const ao = Math.min(1, 0.84 + (edgeDist / 7) * 0.16) * (inRow > row.h * 0.75 ? 0.96 : 1);
    color = color.map(v => v * ao);
    // Lichen and moss in patches; grime streaks running down.
    const l = fbm(x * 1.3 + 400, y * 1.3, 5);
    if (l > 0.68) color = mix(color, l > 0.76 ? moss : lichen, Math.min(0.35, (l - 0.68) * 2));
    const streak = fbm(x * 0.9, y * 0.05, 20, 2);
    if (streak > 0.58) color = mix(color, grime, (streak - 0.58) * 1.1);
    // Each stone bulges from its joints, and stands a little prouder or shyer than its neighbours.
    const bulge = Math.min(1, (edgeDist - 1.6) / 6);
    return [...color.map(v => v * (0.94 + n * 0.12)), 0.3 + bulge * (0.32 + ((k * 7 + r * 5) % 9) * 0.02) + g * 0.2];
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
    // Each course lifts towards its lower edge, where it lies over the one below.
    const height = inX < 1.2 ? 0.1 : 0.2 + (inY / rowH) * 0.6 + n * 0.15;
    return l > 0.7 ? [base * 1.0, base * 1.02, base * 0.82, height] : [base, base, base * 1.02, height];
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
    const cracked = Math.abs(c - 0.5) < 0.012;
    if (cracked) color = color.map(v => v * 0.62);
    const grit = fbm(x, y, 64, 2);
    return [...color.map(v => v * (0.9 + grit * 0.2)), cracked ? 0.1 : band * 0.45 + n * 0.35 + grit * 0.2];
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
    return [...color.map(v => v * (0.93 + fbm(x, y, 128, 2) * 0.14)), ripple * 0.5 + n * 0.5];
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
    const trowel = fbm(x, y, 96, 2);
    return [...color.map(v => v * foot * (0.95 + trowel * 0.1)), 0.4 + n * 0.35 + trowel * 0.15 - Math.max(0, worn - 0.72)];
  });
}

/** Plain plaster for roofs and domes. Spans 4 m. */
export function plasterTexture(painter: Painter, size = 256) {
  const fbm = makeFbm(51, size);
  const white = hex('#f4efe4');
  const stain = hex('#c9bfa9');
  return painter.add(size, (x, y) => {
    const n = fbm(x, y, 4);
    return [...mix(stain, white, Math.min(1, 0.3 + n * 0.95)), 0.3 + n * 0.4];
  });
}

/** Soft tiling noise in one channel, read at a large scale to weather whole walls and fields. */
export function noiseTexture(size = 128) {
  const fbm = makeFbm(71, size);
  const data = new Uint8Array(size * size);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.min(255, Math.max(0, (fbm(i % size, Math.floor(i / size), 4) - 0.5) * 1.7 + 0.5) * 255);
  const texture = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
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

/** The square of ground that the picture of building footprints covers, in metres (see bakeFootprints). */
export const FOOTPRINT = { left: -200, back: -150, span: 400, pixels: 512 };
/** Heights above the ground (metres) at which the richer picture also shows what still stands, in green, blue and alpha. */
export const FOOTPRINT_LEVELS = [4, 8, 13] as const;

type TriplanarOptions = {
  /** Replaces the picture on upward-facing surfaces (roofs). */
  top?: THREE.Texture;
  /** Height of the fort's plateau: walls darken and gather damp near the ground, on it and in the town. */
  shadeBelow?: number;
  /** Ground: darkened where buildings stand on it. */
  ground?: boolean;
  /** How deep the relief is, in metres. */
  relief?: number;
  /** Stronger devices: the normal map of the picture (see slopesOf). */
  slopes?: THREE.Texture;
};

const f1 = (value: number) => value.toFixed(5);
const [l1, l2, l3] = FOOTPRINT_LEVELS;

/**
 * Projects a material's texture from world space along x, y and z
 * (triplanar mapping), so stretched boxes keep true-scale stone blocks, and
 * finishes the surface from the same three reads: relief from the height in
 * alpha, smoother stone than mortar, large-scale weathering, soft contact shade
 * where walls meet the ground, puddles in the rain and lying snow.
 *
 * rich (stronger devices): reads only the sides a surface really faces, which on
 * a flat wall is one read instead of three. That pays for a true normal map and
 * for shade in corners and narrow lanes.
 */
export function createTriplanar(air: AirUniforms, rich = false) {
  return function triplanar(material: THREE.MeshStandardMaterial, metresPerTile: number, { top, shadeBelow, ground = false, relief = 0.028, slopes }: TriplanarOptions = {}) {
    const walls = shadeBelow !== undefined;
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { uSnow: air.uSnow, uWet: air.uWet, uFootprints: air.uFootprints, uNoise: air.uNoise });
      shader.uniforms.topMap = { value: top ?? material.map };
      if (slopes) shader.uniforms.slopeMap = { value: slopes };
      const after = (source: string, chunk: string, code: string[]) => source.replace(`#include <${chunk}>`, [`#include <${chunk}>`, ...code].join('\n'));
      shader.vertexShader = after(shader.vertexShader, 'common', ['varying vec3 vTriPos;', 'varying vec3 vTriNormal;']);
      shader.vertexShader = after(shader.vertexShader, 'fog_vertex', [
        'vec4 triP = vec4(transformed, 1.0);',
        'vec3 triN = objectNormal;',
        '#ifdef USE_INSTANCING',
        '  triP = instanceMatrix * triP;',
        '  mat3 triI = mat3(instanceMatrix);',
        // Divided by the squared scale: a normal leans the other way from a stretch.
        '  triN = triI * (triN / vec3(dot(triI[0], triI[0]), dot(triI[1], triI[1]), dot(triI[2], triI[2])));',
        '#endif',
        'vTriPos = (modelMatrix * triP).xyz;',
        'mat3 triM = mat3(modelMatrix);',
        'vTriNormal = normalize(triM * (triN / vec3(dot(triM[0], triM[0]), dot(triM[1], triM[1]), dot(triM[2], triM[2]))));',
      ]);
      let fragment = after(shader.fragmentShader, 'common', [
        'uniform sampler2D topMap; uniform sampler2D uFootprints; uniform sampler2D uNoise;',
        'uniform float uSnow; uniform float uWet;',
        'varying vec3 vTriPos; varying vec3 vTriNormal;',
        ...(slopes ? ['uniform sampler2D slopeMap;'] : []),
      ]);
      /**
       * One side's share of the picture, and of the relief: u and v are where the picture's axes point in the world.
       * Inside a branch the sharpness of a read is only sure away from the branch's edge, and there the share has
       * faded to nothing. (textureGrad would be sure everywhere, but doubled the cost of a frame.)
       */
      const side = (axis: 'x' | 'y' | 'z', picture: string, at: string, u: string, v: string) => [
        `if (triW.${axis} > 0.0) {`,
        `  vec2 at = ${at};`,
        `  tri += texture2D(${picture}, at) * triW.${axis};`,
        ...(slopes && !(top && axis === 'y') ? [
          `  vec2 falls = texture2D(slopeMap, at).rg * 2.0 - ${f1(256 / 255)};`,
          `  bump += (falls.x * ${u} + falls.y * ${v}) * triW.${axis};`,
        ] : []),
        '}',
      ];
      fragment = fragment.replace('#include <map_fragment>', [
        'vec3 triN = normalize(vTriNormal);',
        'vec3 triW = pow(abs(triN), vec3(6.0));',
        ...(rich ? ['triW = max(triW / (triW.x + triW.y + triW.z) - 0.03, 0.0);'] : []),
        'triW /= (triW.x + triW.y + triW.z);',
        `vec3 triUv = vTriPos * ${f1(1 / metresPerTile)};`,
        ...(rich ? [
          'vec4 tri = vec4(0.0); vec3 bump = vec3(0.0);',
          ...side('x', 'map', 'vec2(triUv.z, -triUv.y)', 'vec3(0.0, 0.0, 1.0)', 'vec3(0.0, -1.0, 0.0)'),
          ...side('y', 'topMap', 'triUv.xz', 'vec3(1.0, 0.0, 0.0)', 'vec3(0.0, 0.0, 1.0)'),
          ...side('z', 'map', 'vec2(triUv.x, -triUv.y)', 'vec3(1.0, 0.0, 0.0)', 'vec3(0.0, -1.0, 0.0)'),
        ] : ['vec4 tri = texture2D(map, vec2(triUv.z, -triUv.y)) * triW.x + texture2D(topMap, triUv.xz) * triW.y + texture2D(map, vec2(triUv.x, -triUv.y)) * triW.z;']),
        'diffuseColor.rgb *= tri.rgb;',
        // Weathering: broad lighter and darker areas, larger than the picture's own tile, so walls do not look papered.
        'vec2 wallAt = abs(triN.x) > abs(triN.z) ? vTriPos.zy : vTriPos.xy;',
        'float broad = texture2D(uNoise, (triN.y > 0.6 ? vTriPos.xz : wallAt) * 0.021).r;',
        'diffuseColor.rgb *= mix(0.84, 1.14, broad);',
        ...(walls ? [
          'bool onPlateau = (vTriPos.x / 64.0) * (vTriPos.x / 64.0) + ((vTriPos.z + 8.0) / 54.0) * ((vTriPos.z + 8.0) / 54.0) < 1.3;',
          `float gy = (onPlateau && vTriPos.y > ${f1(shadeBelow - 0.6)}) ? vTriPos.y - ${f1(shadeBelow)} : vTriPos.y;`,
          'diffuseColor.rgb *= mix(mix(0.58, 1.0, smoothstep(0.0, 2.6, gy)), 1.0, triW.y);',
          // Rain runs down the face in streaks; damp and moss creep up from the foot.
          'float upright = 1.0 - triW.y;',
          'float runs = texture2D(uNoise, vec2(wallAt.x * 0.11, wallAt.y * 0.009)).r;',
          'diffuseColor.rgb *= 1.0 - 0.3 * upright * smoothstep(0.56, 0.85, runs);',
          'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.84, 0.6), upright * smoothstep(3.4, 0.0, gy) * smoothstep(0.35, 0.7, broad) * 0.8);',
          // What stands a step away from the wall, at this height and above: it hides that much of the sky.
          ...(rich ? [
            `vec4 stands = texture2D(uFootprints, (vTriPos.xz + triN.xz * 1.6 - vec2(${f1(FOOTPRINT.left)}, ${f1(FOOTPRINT.back)})) * ${f1(1 / FOOTPRINT.span)});`,
            `float hemmed = mix(mix(mix(stands.r, stands.g, smoothstep(0.0, ${f1(l1)}, gy)), stands.b, smoothstep(${f1(l1)}, ${f1(l2)}, gy)), stands.a, smoothstep(${f1(l2)}, ${f1(l3)}, gy));`,
            // The wall's own edge, softened, reaches a little way out: leave it out of the count.
            `hemmed = clamp((hemmed - 0.16) * 1.2, 0.0, 1.0) * upright * (1.0 - smoothstep(${f1(l3)}, ${f1(l3 + 8)}, gy));`,
          ] : []),
        ] : []),
        ...(ground ? [
          `float beside = texture2D(uFootprints, (vTriPos.xz - vec2(${f1(FOOTPRINT.left)}, ${f1(FOOTPRINT.back)})) * ${f1(1 / FOOTPRINT.span)}).r;`,
          'diffuseColor.rgb *= 1.0 - 0.5 * beside * triW.y;',
        ] : []),
      ].join('\n'));
      // After the instance colours, or a red house would have pink snow. Covers roofs, battlements & spires cleanly.
      fragment = after(fragment, 'color_fragment', [
        'float snowed = uSnow * smoothstep(0.28, 0.58, triN.y + (broad - 0.5) * 0.3 + (tri.a - 0.5) * 0.16);',
        `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0)${ground ? ' * (1.0 - 0.3 * beside)' : ''}, snowed * 0.95);`,
      ]);
      fragment = after(fragment, 'roughnessmap_fragment', [
        // The worn faces of the stones shine a little; joints and dust do not. Rain gathers in the hollows.
        'roughnessFactor = clamp(roughnessFactor - (tri.a - 0.4) * 0.3, 0.05, 1.0);',
        'float puddle = uWet * smoothstep(0.85, 0.97, triN.y) * smoothstep(0.5, 0.32, broad + (tri.a - 0.5) * 0.25);',
        'diffuseColor.rgb *= 1.0 - 0.35 * puddle;',
        'roughnessFactor = mix(mix(roughnessFactor, 0.2, puddle), 0.85, snowed);',
      ]);
      // Relief from how the height changes between neighbouring pixels. It fades with distance, where it would only shimmer.
      const calm = `(1.0 - 0.8 * max(snowed, puddle))${top ? ' * (1.0 - 0.9 * triW.y)' : ''}`;
      if (rich && walls) fragment = after(fragment, 'aomap_fragment', [
        'reflectedLight.indirectDiffuse *= 1.0 - 0.7 * hemmed;',
        'reflectedLight.indirectSpecular *= 1.0 - 0.7 * hemmed;',
        'reflectedLight.directDiffuse *= 1.0 - 0.22 * hemmed;',
      ]);
      fragment = after(fragment, 'normal_fragment_maps', slopes ? [
        `normal = normalize(normal + (viewMatrix * vec4(bump, 0.0)).xyz * ${f1((MAX_SLOPE * relief) / metresPerTile)} * ${calm});`,
      ] : [
        `float reliefAt = ${f1(relief)} * clamp(1.15 - length(vViewPosition) / 95.0, 0.0, 1.0) * ${calm};`,
        'vec2 slope = vec2(dFdx(tri.a), dFdy(tri.a)) * reliefAt;',
        'vec3 alongX = dFdx(-vViewPosition);',
        'vec3 alongY = dFdy(-vViewPosition);',
        'vec3 towardsX = cross(alongY, normal);',
        'vec3 towardsY = cross(normal, alongX);',
        'float turn = dot(alongX, towardsX) * faceDirection;',
        'normal = normalize(abs(turn) * normal - sign(turn) * (slope.x * towardsX + slope.y * towardsY));',
      ]);
      shader.fragmentShader = fragment;
    };
    material.customProgramCacheKey = () => `triplanar-${metresPerTile}-${shadeBelow ?? 'flat'}-${ground}-${relief}-${rich}-${Boolean(slopes)}`;
    return material;
  };
}
