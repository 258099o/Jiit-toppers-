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

function paint(size: number, pixel: (x: number, y: number) => number[], maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [r, g, b] = pixel(x, y);
      const i = (y * size + x) * 4;
      image.data[i] = Math.max(0, Math.min(255, r));
      image.data[i + 1] = Math.max(0, Math.min(255, g));
      image.data[i + 2] = Math.max(0, Math.min(255, b));
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.generateMipmaps = true;
  return texture;
}

/** Dressed sandstone blocks with mortar joints, weathering streaks and grain. Spans 4 m. */
export function sandstoneTexture(aniso: number, size = 512) {
  const fbm = makeFbm(11, size);
  const grain = makeFbm(12, size);
  const rand = prng(13);
  const rows = 8;
  const rowH = size / rows;
  const blocks: Array<{ edges: number[]; shade: number[] }> = [];
  for (let r = 0; r < rows; r += 1) {
    const edges: number[] = [];
    const shade: number[] = [];
    let x = Math.floor(rand() * 90);
    const start = x;
    while (x < start + size) {
      edges.push(x % size);
      shade.push(0.94 + rand() * 0.11);
      x += 70 + Math.floor(rand() * 90);
    }
    blocks.push({ edges: edges.sort((a, b) => a - b), shade });
  }
  const light = hex('#d8ad7c');
  const dark = hex('#bb8a5c');
  const mortar = hex('#a88a6a');
  return paint(size, (x, y) => {
    const r = Math.floor(y / rowH);
    const inRow = y - r * rowH;
    const { edges, shade } = blocks[r];
    let k = 0;
    let gap = size;
    for (let i = 0; i < edges.length; i += 1) {
      const d = Math.min(Math.abs(x - edges[i]), size - Math.abs(x - edges[i]));
      if (d < gap) gap = d;
      if (x >= edges[i]) k = i;
    }
    const edgeDist = Math.min(gap, inRow, rowH - inRow);
    const n = fbm(x, y, 4);
    const g = grain(x, y, 64, 2);
    if (edgeDist < 1.5) return mix(mortar, dark, n * 0.5).map(v => v * (0.92 + g * 0.1));
    let color = mix(dark, light, Math.min(1, Math.max(0, n * 1.1)));
    const ao = edgeDist < 5 ? 0.9 + (edgeDist / 5) * 0.1 : 1;
    const streak = 0.94 + fbm(x * 0.2, y * 0.02, 16, 2) * 0.08;
    const s = shade[k % shade.length] * ao * streak * (0.95 + g * 0.1);
    color = color.map(v => v * s);
    return color;
  }, aniso);
}

/** Stratified cliff rock with cracks. Spans 12 m. */
export function rockTexture(aniso: number, size = 512) {
  const fbm = makeFbm(21, size);
  const crack = makeFbm(22, size);
  const light = hex('#b98758');
  const dark = hex('#7d5233');
  return paint(size, (x, y) => {
    const warp = fbm(x, y, 3) * 60;
    const band = 0.5 + 0.5 * Math.sin(((y + warp) / size) * Math.PI * 2 * 9);
    const n = fbm(x, y, 8);
    let color = mix(dark, light, band * 0.55 + n * 0.45);
    const c = crack(x, y, 6, 3);
    if (Math.abs(c - 0.5) < 0.012) color = color.map(v => v * 0.62);
    return color.map(v => v * (0.9 + fbm(x, y, 64, 2) * 0.2));
  }, aniso);
}

/** Wind-rippled desert sand. Spans 20 m. */
export function sandTexture(aniso: number, size = 512) {
  const fbm = makeFbm(31, size);
  const base = hex('#d4ab76');
  const lightC = hex('#e6c597');
  return paint(size, (x, y) => {
    const warp = fbm(x, y, 3) * 50;
    const ripple = 0.5 + 0.5 * Math.sin(((x + y * 0.3 + warp) / size) * Math.PI * 2 * 24);
    const n = fbm(x, y, 6);
    const color = mix(base, lightC, n * 0.7 + ripple * 0.18);
    return color.map(v => v * (0.93 + fbm(x, y, 128, 2) * 0.14));
  }, aniso);
}

/**
 * Lime-washed plaster facade (near white, tinted per house). Spans 4 m, one storey.
 * Windows, frames and doors are real geometry (life.ts), so the texture carries
 * only weathering: patchy wash, rain streaks running down from each floor ledge,
 * and grime splashed up at the foot.
 */
export function facadeTexture(aniso: number, size = 512) {
  const fbm = makeFbm(41, size);
  const streaks = makeFbm(42, size);
  const white = hex('#f2f0ea');
  const stain = hex('#bdb6a6');
  const grime = hex('#9d9282');
  return paint(size, (x, y) => {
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
  }, aniso);
}

/** Plain plaster for roofs and domes. Spans 4 m. */
export function plasterTexture(aniso: number, size = 256) {
  const fbm = makeFbm(51, size);
  const white = hex('#f4efe4');
  const stain = hex('#c9bfa9');
  return paint(size, (x, y) => mix(stain, white, Math.min(1, 0.3 + fbm(x, y, 4) * 0.95)), aniso);
}

/** Soft round puff for smoke and glow sprites. */
export function puffTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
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
