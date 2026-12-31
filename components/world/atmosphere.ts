import * as THREE from 'three';
import type { Sky } from 'three/addons/objects/Sky.js';
import { softBlur } from '@/lib/world/surface.mjs';
import { FOOTPRINT, FOOTPRINT_LEVELS, prng, puffTexture } from './textures';

/**
 * Air and weather for the fort: wind in the flags and pines, falling rain and
 * snow, chimney smoke and sparks, shafts of low sun, and the soft shade where
 * buildings meet the ground. All of it is worked out in shaders from one clock,
 * so nothing is uploaded per frame, and a still fort simply leaves the clock alone.
 */

/** Shared by every shader of one fort, so a change of weather is a change of numbers. */
export type AirUniforms = {
  /** Seconds of wind so far; it runs faster in a gale and stops when the fort is still. */
  uWind: { value: number };
  /** How far things bend: 1 in a light breeze. */
  uGust: { value: number };
  uSnow: { value: number };
  uWet: { value: number };
  /** Shade on the ground beside buildings, seen from above. Red only. */
  uFootprints: { value: THREE.Texture | null };
  /** Soft tiling noise, for weathering that does not repeat with the masonry. */
  uNoise: { value: THREE.Texture | null };
};

export const createAir = (): AirUniforms => ({
  uWind: { value: 0 }, uGust: { value: 1 }, uSnow: { value: 0 }, uWet: { value: 0 }, uFootprints: { value: null }, uNoise: { value: null },
});

/** One value for every material: three.js copies uniforms material by material, and this copies to itself. */
class SharedVector4 extends THREE.Vector4 {
  clone() { return this as unknown as this; }
}

/** The part of the grade that follows the hour and the weather (see gradeFor). w of the lights: how vivid. */
export type GradeUniforms = { uGradeShadows: { value: THREE.Vector4 }; uGradeLights: { value: THREE.Vector4 } };
const grade: GradeUniforms = { uGradeShadows: { value: new SharedVector4(0, 0, 0, 0) }, uGradeLights: { value: new SharedVector4(0, 0, 0, 0) } };
const plainToneMapping = THREE.ShaderChunk.tonemapping_pars_fragment;

/**
 * The colour grade: slightly cooler shadows and warmer lights, laid into the
 * tone mapping every material already does, so it costs no extra pass. With
 * `varying` it also follows the hour and the weather, through the uniforms it
 * returns. A shader that never hears of them reads zero, which is the usual grade.
 */
export function gradeColours(renderer: THREE.WebGLRenderer, varying: boolean): GradeUniforms {
  const [shadows, lights, vivid] = varying ? [' + uGradeShadows.rgb', ' + uGradeLights.rgb', ' + uGradeLights.w'] : ['', '', ''];
  THREE.ShaderChunk.tonemapping_pars_fragment = plainToneMapping.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    [
      ...(varying ? ['uniform vec4 uGradeShadows;', 'uniform vec4 uGradeLights;'] : []),
      'vec3 CustomToneMapping( vec3 color ) {',
      '  float light = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );',
      `  color = mix( vec3( light ), color, 1.1${vivid} );`,
      `  color *= mix( vec3( 0.93, 0.98, 1.09 )${shadows}, vec3( 1.035, 1.0, 0.955 )${lights}, smoothstep( 0.02, 0.6, light * toneMappingExposure ) );`,
      '  return ACESFilmicToneMapping( max( color, vec3( 0.0 ) ) );',
      '}',
    ].join('\n'),
  );
  if (varying) for (const lib of Object.values(THREE.ShaderLib)) Object.assign(lib.uniforms, grade);
  renderer.toneMapping = THREE.CustomToneMapping;
  return grade;
}

const swap = (source: string, chunk: string, after: string) => source.replace(`#include <${chunk}>`, `#include <${chunk}>\n${after}`);

/** What the weather and a low sun lay over the physical sky. */
export type SkyCast = {
  /** The colour of the air: the fog's own, so sky and hills meet without a seam. */
  uVeilColor: { value: THREE.Color };
  uVeil: { value: number };
  uGlow: { value: number };
};

/** Bad weather hides the blue behind grey air, and the horizon warms at sunrise and sunset, most of all round the sun. */
export function castSky(sky: Sky, cast: SkyCast) {
  Object.assign(sky.material.uniforms, cast);
  sky.material.fragmentShader = sky.material.fragmentShader
    .replace('void main() {', 'uniform vec3 uVeilColor;\nuniform float uVeil;\nuniform float uGlow;\nvoid main() {')
    .replace('gl_FragColor = vec4( texColor, 1.0 );', [
      'float low = exp( -max( direction.y, 0.0 ) * 5.5 );',
      'float sunward = 0.5 + 0.5 * dot( normalize( direction.xz + 1e-5 ), normalize( vSunDirection.xz + 1e-5 ) );',
      'vec3 warm = mix( vec3( 0.52, 0.22, 0.26 ), vec3( 1.0, 0.36, 0.09 ), sunward * sunward * ( 0.4 + 0.6 * low ) );',
      'texColor = mix( texColor, warm, uGlow * low * mix( 0.42, 0.85, sunward * sunward ) );',
      // Clouds still show a little through the veil, so a rainy sky is not one flat sheet.
      'float seen = dot( texColor, vec3( 0.2126, 0.7152, 0.0722 ) );',
      'texColor = mix( texColor, uVeilColor * ( 0.72 + 0.4 * smoothstep( 0.1, 1.2, seen ) ), uVeil );',
      'gl_FragColor = vec4( texColor, 1.0 );',
    ].join('\n'));
}

/** Snow on whatever faces up, for materials without a masonry picture: ledges, awnings, doors, hedges. */
export function snowTops(material: THREE.Material, air: AirUniforms) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uSnow = air.uSnow;
    shader.vertexShader = swap(shader.vertexShader, 'common', 'varying float vFacingUp;');
    shader.vertexShader = swap(shader.vertexShader, 'defaultnormal_vertex', 'vFacingUp = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz).y;');
    shader.fragmentShader = swap(shader.fragmentShader, 'common', 'uniform float uSnow;\nvarying float vFacingUp;');
    shader.fragmentShader = swap(shader.fragmentShader, 'color_fragment', 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0), uSnow * smoothstep(0.28, 0.58, vFacingUp) * 0.95);');
  };
  material.customProgramCacheKey = () => 'snow-tops';
}

/** Cloth that ripples along its length. Only geometry with an `aWind` attribute (0 at the pole, 1 at the free end) moves. */
export function windCloth(material: THREE.MeshStandardMaterial, air: AirUniforms) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uWind: air.uWind, uGust: air.uGust });
    shader.vertexShader = swap(shader.vertexShader, 'common', 'uniform float uWind;\nuniform float uGust;\nattribute float aWind;\nfloat clothPhase() { return aWind * 6.5 - uWind * 5.0 + modelMatrix[3].x * 0.7 + modelMatrix[3].z * 0.4; }');
    shader.vertexShader = swap(shader.vertexShader, 'beginnormal_vertex', 'objectNormal.x -= cos(clothPhase()) * 0.45 * aWind * min(uGust, 1.6);');
    shader.vertexShader = swap(shader.vertexShader, 'begin_vertex', [
      'float bend = aWind * min(uGust, 1.6);',
      'transformed.z += sin(clothPhase()) * 0.2 * bend;',
      'transformed.y += sin(clothPhase() * 0.6 + 1.0) * 0.07 * bend;',
    ].join('\n'));
  };
  material.customProgramCacheKey = () => 'wind-cloth';
  return material;
}

/** Pines: the tips lean and sway, and snow settles on the boughs. */
export function windTrees(material: THREE.MeshStandardMaterial, air: AirUniforms) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uWind: air.uWind, uGust: air.uGust, uSnow: air.uSnow });
    shader.vertexShader = swap(shader.vertexShader, 'common', 'uniform float uWind;\nuniform float uGust;\nvarying float vUpward;');
    shader.vertexShader = swap(shader.vertexShader, 'begin_vertex', [
      'vUpward = position.y + 0.5;',
      '#ifdef USE_INSTANCING',
      '  float gustPhase = instanceMatrix[3].x * 0.09 + instanceMatrix[3].z * 0.07;',
      '  float sway = (sin(uWind * 1.3 + gustPhase) + 0.4 * sin(uWind * 3.1 + gustPhase * 4.0)) * 0.07 * uGust * vUpward;',
      '  transformed.x += sway;',
      '  transformed.z += sway * 0.5;',
      '#endif',
    ].join('\n'));
    shader.fragmentShader = swap(shader.fragmentShader, 'common', 'uniform float uSnow;\nvarying float vUpward;');
    // Thickest near the top of each tier, thinning to green at the skirt.
    shader.fragmentShader = swap(shader.fragmentShader, 'color_fragment', 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0), uSnow * smoothstep(0.12, 0.56, vUpward) * 0.9);');
  };
  material.customProgramCacheKey = () => 'wind-trees';
  return material;
}

/** Rain made by life.ts is a still picture of streaks; this lets it fall, each streak wrapping round on its own. */
export function fallingRain(rain: THREE.LineSegments, air: AirUniforms) {
  const material = rain.material as THREE.LineBasicMaterial;
  material.onBeforeCompile = shader => {
    shader.uniforms.uWind = air.uWind;
    shader.vertexShader = swap(shader.vertexShader, 'common', 'uniform float uWind;');
    // Odd vertices are the lower ends, 2.6 m below their streak's top.
    shader.vertexShader = swap(shader.vertexShader, 'begin_vertex', 'float tail = (gl_VertexID & 1) == 1 ? 2.6 : 0.0;\ntransformed.y = mod(transformed.y + tail - uWind * 24.0, 150.0) - tail;');
  };
  material.customProgramCacheKey = () => 'falling-rain';
}

/**
 * Water that moves: a few crossing swells worked out in the shader, so there is
 * nothing to upload. The sky's own light gives the
 * reflections. It freezes over when snow lies, and rain roughens it.
 *
 * @param wave length of the longest ripple, in metres
 */
export function movingWater(material: THREE.MeshStandardMaterial, air: AirUniforms, wave: number) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uWind: air.uWind, uGust: air.uGust, uSnow: air.uSnow, uWet: air.uWet, uNoise: air.uNoise, uWave: { value: wave } });
    shader.vertexShader = swap(shader.vertexShader, 'common', 'varying vec2 vAfloat;');
    shader.vertexShader = swap(shader.vertexShader, 'fog_vertex', 'vAfloat = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = swap(shader.fragmentShader, 'common', [
      'uniform float uWind; uniform float uGust; uniform float uSnow; uniform float uWet; uniform float uWave; uniform sampler2D uNoise; varying vec2 vAfloat;',
      'vec2 swell(vec2 at, vec2 way, float speed, float late) { return way * cos(dot(at, way) + uWind * speed + late); }',
    ].join('\n'));
    shader.fragmentShader = swap(shader.fragmentShader, 'color_fragment', 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.7, 0.78), uSnow * 0.8);');
    shader.fragmentShader = swap(shader.fragmentShader, 'roughnessmap_fragment', 'roughnessFactor = mix(roughnessFactor + 0.12 * uWet, 0.5, uSnow);');
    shader.fragmentShader = swap(shader.fragmentShader, 'normal_fragment_maps', [
      'vec2 at = vAfloat * 6.2832 / uWave;',
      // Gusts: they hold the ripples back here and there, or they would line up into a grid, and leave smooth lanes between.
      'float gusts = texture2D(uNoise, vAfloat / uWave * 0.045 + uWind * 0.0012).r;',
      'float fine = texture2D(uNoise, vAfloat.yx / uWave * 0.17 - uWind * 0.002).r;',
      'vec2 lean = swell(at, vec2(0.5, 0.87), 1.1, gusts * 6.0) + swell(at, vec2(-0.7, 1.5), 1.5, fine * 5.0) * 0.6 + swell(at, vec2(1.3, 2.3), 2.1, fine * -7.0) * 0.35 + swell(at, vec2(-2.9, 1.9), 2.9, gusts * 9.0) * 0.2;',
      // Ripples smaller than a pixel would only sparkle.
      'float seen = 1.0 / (1.0 + 2.0 * dot(fwidth(at), vec2(1.0)));',
      'lean *= 0.075 * smoothstep(0.2, 0.75, gusts) * min(uGust, 1.8) * (1.0 - uSnow) * seen;',
      'normal = normalize(normal + (viewMatrix * vec4(lean.x, 0.0, lean.y, 0.0)).xyz);',
    ].join('\n'));
  };
  material.customProgramCacheKey = () => 'moving-water';
  return material;
}

const POINT_FOG = 'float fogAmount = 1.0 - exp(-fogDensity * fogDensity * vDepth * vDepth);';

/** Snowflakes for live snow. Built the first time it snows. */
export function buildSnowfall(air: AirUniforms, lowPower: boolean) {
  const rand = prng(92);
  const spots = Array.from({ length: lowPower ? 1500 : 3600 }, () => [(rand() - 0.5) * 300, rand() * 90, -100 + rand() * 260]).flat();
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uWind: air.uWind, uGust: air.uGust, uLight: { value: 1 }, uSize: { value: 1 } },
    vertexShader: [
      'uniform float uWind; uniform float uGust; uniform float uSize; varying float vFade;',
      'void main() {',
      '  vec3 p = position;',
      '  float k = fract(position.x * 7.31);',
      '  p.y = mod(p.y - uWind * (1.6 + k), 90.0);',
      '  p.x += sin(uWind * 0.7 + k * 40.0) * 1.2 + mod(uWind * uGust * 1.4, 300.0);',
      '  p.x = mod(p.x + 150.0, 300.0) - 150.0;',
      '  vec4 view = modelViewMatrix * vec4(p, 1.0);',
      '  gl_Position = projectionMatrix * view;',
      '  gl_PointSize = clamp(uSize * (0.2 + 0.16 * k) / -view.z, 1.0, 9.0);',
      '  vFade = smoothstep(2.0, 9.0, -view.z) * (1.0 - smoothstep(110.0, 210.0, -view.z));',
      '}',
    ].join('\n'),
    fragmentShader: 'uniform float uLight; varying float vFade; void main() { float d = length(gl_PointCoord * 2.0 - 1.0); gl_FragColor = vec4(vec3(0.94, 0.96, 1.0) * uLight, (1.0 - smoothstep(0.4, 1.0, d)) * vFade * 0.85); }',
  });
  const flakes = new THREE.Points(geometry, material);
  flakes.frustumCulled = false;
  return flakes;
}

type Vent = { x: number; y: number; z: number; /** Sparks rather than smoke. */ sparks?: boolean };

/** Smoke from chimneys and sparks from the watchtower brazier: one draw call, moved in the shader. */
export function buildSmoke(vents: Vent[], air: AirUniforms) {
  const rand = prng(93);
  const spots: number[] = [];
  /** x: where in its life each puff starts, y: a random number, z: 1 for a spark. */
  const seeds: number[] = [];
  for (const { x, y, z, sparks } of vents) {
    const n = sparks ? 22 : 9;
    for (let i = 0; i < n; i += 1) {
      spots.push(x, y, z);
      seeds.push((i + rand() * 0.6) / n, rand(), sparks ? 1 : 0);
    }
  }
  const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(spots, 3))
    .setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 3));
  const puff = puffTexture();
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uPuff: { value: puff }, uDay: { value: 1 }, uSize: { value: 1 } },
    vertexShader: [
      'uniform float uWind; uniform float uGust; uniform float uDay; uniform float uSize; attribute vec3 aSeed; varying vec4 vTint; varying float vDepth;',
      'void main() {',
      '  bool spark = aSeed.z > 0.5;',
      '  float age = fract(aSeed.x + uWind * (spark ? 0.42 : 0.07) * (0.8 + 0.4 * aSeed.y));',
      '  vec3 p = position;',
      '  float lean = age * age * min(uGust, 2.0);',
      '  p.x += lean * (spark ? 2.6 : 7.0) + sin(uWind * 1.7 + aSeed.y * 40.0) * (spark ? 0.7 : 0.35) * age;',
      '  p.z += cos(uWind * 1.3 + aSeed.y * 60.0) * (spark ? 0.7 : 0.35) * age + lean * (spark ? 0.6 : 2.0);',
      '  p.y += age * (spark ? 5.0 : 8.5);',
      '  vec4 view = modelViewMatrix * vec4(p, 1.0);',
      '  vDepth = -view.z;',
      '  gl_Position = projectionMatrix * view;',
      '  float metres = spark ? 0.2 : mix(0.9, 4.4, age);',
      '  gl_PointSize = clamp(uSize * metres / vDepth, spark ? 1.5 : 1.0, 90.0);',
      '  float smoke = smoothstep(0.0, 0.12, age) * (1.0 - age) * 0.34;',
      '  vTint = spark ? vec4(vec3(1.5, 0.36, 0.05), (1.0 - age) * (1.0 - uDay)) : vec4(mix(vec3(0.035, 0.045, 0.075), vec3(0.62, 0.61, 0.6), uDay), smoke);',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform sampler2D uPuff; uniform vec3 fogColor; uniform float fogDensity; varying vec4 vTint; varying float vDepth;',
      'void main() {',
      '  float a = texture2D(uPuff, gl_PointCoord).a * vTint.a;',
      '  if (a < 0.004) discard;',
      `  ${POINT_FOG}`,
      '  gl_FragColor = vec4(mix(vTint.rgb, fogColor, fogAmount), a);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '}',
    ].join('\n'),
  });
  Object.assign(material.uniforms, { uWind: air.uWind, uGust: air.uGust });
  const smoke = new THREE.Points(geometry, material);
  smoke.frustumCulled = false;
  smoke.renderOrder = 4;
  return { mesh: smoke, material, texture: puff };
}

/** Shafts of low sun between the towers: a few soft planes lying along the light, each turned to face the camera. */
export function buildSunShafts(spots: Array<readonly [x: number, y: number, z: number, width: number, length: number]>) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.attributes.position);
  geometry.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(([x, y, z]) => [x, y, z])), 3));
  geometry.setAttribute('aSpan', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(([, , , w, l]) => [w, l])), 2));
  geometry.instanceCount = spots.length;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uSun: { value: new THREE.Vector3(0, 1, 0) }, uColor: { value: new THREE.Color('#ffd9a0') }, uStrength: { value: 0 } },
    vertexShader: [
      'uniform vec3 uSun; attribute vec3 aSpot; attribute vec2 aSpan; varying vec2 vAt; varying float vEdgeOn;',
      'void main() {',
      '  vAt = position.xy + 0.5;',
      '  vec3 toEye = normalize(cameraPosition - aSpot);',
      '  vec3 across = cross(uSun, toEye);',
      // Looking straight along the light there is no plane to turn: fade it out.
      '  vEdgeOn = smoothstep(0.06, 0.3, length(across));',
      '  across = normalize(across + vec3(1e-4));',
      '  vec3 p = aSpot + uSun * (position.y + 0.5) * aSpan.y + across * position.x * aSpan.x * (1.25 - 0.45 * vAt.y);',
      '  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uColor; uniform float uStrength; varying vec2 vAt; varying float vEdgeOn;',
      'void main() {',
      '  float across = 1.0 - abs(vAt.x * 2.0 - 1.0);',
      '  float along = smoothstep(0.0, 0.25, vAt.y) * (1.0 - smoothstep(0.35, 1.0, vAt.y));',
      '  float bands = 0.75 + 0.25 * sin(vAt.x * 17.0) * sin(vAt.x * 7.0 + 1.0);',
      '  gl_FragColor = vec4(uColor, across * across * (3.0 - 2.0 * across) * along * bands * vEdgeOn * uStrength);',
      '}',
    ].join('\n'),
  });
  const shafts = new THREE.Mesh(geometry, material);
  shafts.frustumCulled = false;
  shafts.renderOrder = 5;
  shafts.visible = false;
  return { mesh: shafts, material };
}

/** Something that stands on the ground. height: of its top above that ground, in metres. */
export type Standing = { outline: number[]; height: number } | { x: number; z: number; radius: number; height: number };

/**
 * Ambient occlusion baked once: every building's outline seen from above,
 * softened, so the ground darkens beside it. It stands in for the shadows that
 * phones do not draw, and fills in the corners that sunlight shadows miss.
 *
 * With `levels` the picture has three more channels: what still stands above
 * each of FOOTPRINT_LEVELS, from which walls know how much sky they can see.
 *
 * outline: corners as x, z pairs
 */
export function bakeFootprints(standing: Standing[], levels: boolean) {
  const { left, back, span, pixels } = FOOTPRINT;
  const canvas = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: pixels, height: pixels }) : new OffscreenCanvas(pixels, pixels);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  const floors = levels ? [-Infinity, ...FOOTPRINT_LEVELS] : [-Infinity];
  const picture = new Uint8Array(pixels * pixels * floors.length);
  const shade = new Uint8Array(pixels * pixels);
  if (ctx) floors.forEach((floor, channel) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixels, pixels);
    ctx.setTransform(pixels / span, 0, 0, pixels / span, (-left * pixels) / span, (-back * pixels) / span);
    ctx.fillStyle = '#f00';
    const tall = standing.filter(s => s.height > floor);
    ctx.beginPath();
    for (const s of tall) {
      if (!('outline' in s)) continue;
      ctx.moveTo(s.outline[0], s.outline[1]);
      for (let i = 2; i < s.outline.length; i += 2) ctx.lineTo(s.outline[i], s.outline[i + 1]);
      ctx.closePath();
    }
    // Filled apart from the circles: outlines wound the other way would cut holes in each other.
    ctx.fill();
    ctx.beginPath();
    for (const s of tall) {
      if ('outline' in s) continue;
      ctx.moveTo(s.x + s.radius, s.z);
      ctx.arc(s.x, s.z, s.radius, 0, Math.PI * 2);
    }
    ctx.fill();
    const { data } = ctx.getImageData(0, 0, pixels, pixels);
    for (let i = 0; i < shade.length; i += 1) shade[i] = data[i * 4 + 3];
    softBlur(shade, pixels, 2);
    for (let i = 0; i < shade.length; i += 1) picture[i * floors.length + channel] = shade[i];
  });
  const texture = new THREE.DataTexture(picture, pixels, pixels, levels ? THREE.RGBAFormat : THREE.RedFormat);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
