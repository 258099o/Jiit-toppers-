import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { HOME_PATH, STATIONS, TOP, type Station, type Vec3 } from '@/lib/world/stations';
import type { FestivalLook } from '@/lib/calendar/festivals.mjs';
import { daylightFor, type Weather } from '@/lib/world/sky.mjs';
import { istHour, lampShare, townActivity } from '@/lib/world/town-clock.mjs';
import { buildCityDetails, buildFestivals, buildRain, buildVillagers, inHouse, type HouseSpot } from './life';
import { buildFestivalScene } from './festival-scenes';
import { buildMobs } from './mobs';
import { createPace } from '@/lib/world/pace.mjs';
import { mergeShapes } from '@/lib/world/merge.mjs';
import { crowd, fineGround, LOCH } from '@/lib/world/relief.mjs';
import { gradeFor, horizonGlow, lookFor, mixLooks, shaftStrength, type Look } from '@/lib/world/surface.mjs';
import { bakeFootprints, buildSmoke, buildSnowfall, buildSunShafts, castSky, createAir, fallingRain, gradeColours, movingWater, snowTops, windCloth, windTrees, type SkyCast, type Standing } from './atmosphere';
import { createPainter, createTriplanar, facadeTexture, noiseTexture, plasterTexture, prng, puffTexture, rockTexture, roofTexture, sandTexture, sandstoneTexture } from './textures';

/**
 * The 3D fort behind every page: a grey-stone castle of the old kingdoms, with
 * slate spires, square battlements and a keep, on a rock plateau above a town
 * of stone and timber houses under slate and tile roofs and dark pine woods,
 * lit by a physically based sky. Everything is built in
 * code (no downloaded models or images).
 *
 * The sky follows the real sun over JIIT Noida (or a fixed day or night look),
 * the live weather on campus and the festival on the calendar.
 *
 * The camera walks a path on the landing page as you scroll and flies to a part
 * of the fort when you change page. People, wind, clouds, smoke and falling rain
 * move only while "people and animals" is on and motion is welcome; otherwise
 * frames are drawn only while the camera is moving.
 *
 * This file never touches the page: it is given a canvas and told the size, the
 * scroll and the sky, so it runs in a worker (see fort-host.ts), where waiting
 * for the graphics driver cannot freeze the site.
 */

export type SkyState = {
  /** live: use the real sun; day / night: a fixed look. */
  mode: 'live' | 'day' | 'night';
  /** Sun elevation and azimuth (degrees), used in live mode. */
  elevation: number;
  azimuth: number;
  /** The real moon over JIIT Noida (see moonPosition in lib/world/sky.mjs); absent: a fixed full moon. */
  moon?: { elevation: number; azimuth: number; illumination: number; waxing: boolean };
  weather: Weather;
  /** Only the name of the look: the sky is posted to a worker, so it must stay plain data. */
  festival: FestivalLook | null;
};

/** The canvas in CSS pixels, and device pixels per CSS pixel. */
export type FortView = { width: number; height: number; dpr: number };

export type FortWorld = {
  /** Fly to another part of the fort; scroll is how far down the new page is (0 to 1). */
  setStation: (key: string, scroll: number) => void;
  setScroll: (scroll: number) => void;
  setPointer: (x: number, y: number) => void;
  setView: (view: FortView) => void;
  /** False in a background tab: nothing is drawn. */
  setVisible: (visible: boolean) => void;
  setSky: (sky: SkyState) => void;
  setStill: (still: boolean, scroll: number) => void;
  /** People and animals walking about (still if the device asks for reduced motion). */
  setLife: (on: boolean) => void;
  dispose: () => void;
};

/** Everything the fort needs to start; plain data, so it can be posted to a worker. */
export type FortSettings = { view: FortView; scroll: number; visible: boolean; sky: SkyState; still: boolean; station: string; lowPower: boolean; life: boolean };

type Hooks = {
  /** Called between the steps of the build, so the thread can do other work. */
  pause: () => Promise<void>;
  /** How long the textures may be painted before the next pause. */
  sliceMs: number;
  /** True once nobody wants the fort any more: the build stops at the next step. */
  cancelled: () => boolean;
  /** The first picture is on the canvas. */
  onReady: () => void;
  /** This device cannot animate the fort and keep the page smooth; it has become a still picture. */
  onTooSlow: () => void;
};

const v3 = (p: Vec3) => new THREE.Vector3(p[0], p[1], p[2]);

/** Wall outline seen from above (x, z). The gap between the last and first point is the main gate. */
const WALL: Array<[number, number]> = [
  [-8, 26], [-30, 20], [-42, 4], [-40, -20], [-26, -36], [0, -42], [24, -36], [40, -22], [44, 0], [34, 18], [8, 26],
];

/** Showcase sun and moon directions framed cleanly above the fort ramparts on the horizon. */
const DAY_SHOWCASE_EL = 11.5;
const DAY_SHOWCASE_AZ = 338;
const NIGHT_SHOWCASE_EL = -18;
const SUN_DIR = new THREE.Vector3(-0.37, 0.2, -0.91).normalize();
const MOON_DIR = new THREE.Vector3(0.34, 0.15, -0.93).normalize();

const LOOK = {
  day: { fog: '#b9c3cf', fogDensity: 0.0015, exposure: 0.9, env: 0.45, light: '#ffdcae', intensity: 4.2, windows: 0, brazier: 0 },
  night: { fog: '#162445', fogDensity: 0.0018, exposure: 1.24, env: 1.15, light: '#cadcff', intensity: 1.85, windows: 2.25, brazier: 115 },
};

/** Builds the fort step by step. Null if it was cancelled on the way; everything made so far is then released. */
export async function createFortWorld(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  { view, scroll: initialScroll, visible: initiallyVisible, sky: initialSky, still, station, lowPower, life }: FortSettings,
  { pause, sliceMs, cancelled, onReady, onTooSlow }: Hooks,
): Promise<FortWorld | null> {
  // Normal maps, shade in corners, finer ground, moving water and a grade that follows the hour:
  // not for phones and modest laptops, nor for anyone who asked for less motion (or a slow device's still picture).
  const rich = !lowPower && !still;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower && view.dpr < 2, powerPreference: lowPower ? 'low-power' : 'high-performance' });
  renderer.setPixelRatio(Math.min(view.dpr, lowPower ? 0.85 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Reading each shader's log back stops the page until the graphics driver has finished with it.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
  const grade = gradeColours(renderer, rich);
  renderer.shadowMap.enabled = !lowPower;
  // Not PCFSoftShadowMap: three.js replaced it with this one and, noticing only at the first
  // picture, compiled every shader a second time while the thread waited.
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Shadows only change when the sun moves or the gate swings; walkers cast none.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const texSize = lowPower ? 256 : 512;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 3000);
  const fog = new THREE.FogExp2(LOOK.day.fog, LOOK.day.fogDensity);
  scene.fog = fog;

  /** Things the scene graph does not lead to, released with it. */
  const owned: Array<{ dispose: () => void }> = [];
  const own = <T extends { dispose: () => void }>(thing: T) => { owned.push(thing); return thing; };
  const painter = createPainter(aniso);
  let released = false;
  function release() {
    if (released) return;
    released = true;
    scene.traverse(object => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) material.forEach(m => m.dispose());
      else material?.dispose();
      if (object instanceof THREE.InstancedMesh || object instanceof THREE.Light) object.dispose();
    });
    owned.forEach(thing => thing.dispose());
    painter.dispose();
    renderer.dispose();
    // Hands the graphics memory back now rather than whenever the canvas is collected.
    renderer.forceContextLoss();
  }
  /** A turn for the rest of the thread. True if the build should stop here. */
  const stop = async () => {
    await pause();
    if (cancelled()) release();
    return released;
  };
  if (await stop()) return null;

  // ---------------------------------------------------------------- textures and materials
  const T = {
    sandstone: sandstoneTexture(painter, texSize),
    rock: rockTexture(painter, texSize),
    sand: sandTexture(painter, texSize),
    plaster: plasterTexture(painter, Math.min(256, texSize)),
  };
  const air = createAir();
  air.uNoise.value = own(noiseTexture());
  const triplanar = createTriplanar(air, rich);
  /** Normal maps for the masonry and the cliffs. */
  const S = rich ? { stone: painter.slopesOf(T.sandstone), rock: painter.slopesOf(T.rock) } : {};
  const stdMat = (params: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...params });
  const M = {
    sand: triplanar(stdMat({ map: T.sand, color: '#a3a98c', roughness: 1 }), 18, { ground: true, relief: 0.012 }),
    rock: triplanar(stdMat({ map: T.rock, color: '#978f85', roughness: 0.96 }), 14, { top: T.sand, relief: 0.2, slopes: S.rock }),
    ground: triplanar(stdMat({ map: T.sand, color: '#a3ab86', roughness: 1, vertexColors: true }), 18, { ground: true, relief: 0.012 }),
    stone: triplanar(stdMat({ map: T.sandstone, color: '#cdc7bc' }), 4, { shadeBelow: TOP, slopes: S.stone }),
    // Curtain walls lean back into the sun, so they are a shade darker to stay granite rather than bleach.
    wallStone: triplanar(stdMat({ map: T.sandstone, color: '#c0b9ad' }), 4, { shadeBelow: TOP, slopes: S.stone }),
    stoneDark: triplanar(stdMat({ map: T.sandstone, color: '#a19f9a' }), 4, { shadeBelow: TOP, slopes: S.stone }),
    // Dressed quoins and string courses in a lighter, finer stone, as on real castles.
    trim: triplanar(stdMat({ map: T.sandstone, color: '#c2bdb3', roughness: 0.88 }), 2.5, { shadeBelow: TOP, slopes: S.stone }),
    paving: triplanar(stdMat({ map: T.sandstone, color: '#a8a8a3', roughness: 0.95 }), 3.2, { ground: true, relief: 0.018, slopes: S.stone }),
    // Slate for the spires and roofs.
    dome: triplanar(stdMat({ map: T.plaster, color: '#3e4552', roughness: 0.62 }), 4, { relief: 0.02 }),
    house: triplanar(stdMat({ map: T.sandstone, roughness: 0.92 }), 3.2, { top: T.plaster, shadeBelow: TOP, slopes: S.stone }),
    // Lime-plastered fronts, washed in cream, ochre and faded terracotta, streaked by the rain.
    plastered: triplanar(stdMat({ map: facadeTexture(painter, Math.min(512, texSize)), roughness: 0.95 }), 4, { top: T.plaster, shadeBelow: TOP, relief: 0.02 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#2a2016', roughness: 0.6, emissive: '#ffb45a', emissiveIntensity: 0 }),
    brass: stdMat({ color: '#a8863c', roughness: 0.4, metalness: 0.85 }),
    wood: stdMat({ color: '#4b3220', roughness: 0.85 }),
    iron: stdMat({ color: '#2d2823', roughness: 0.55, metalness: 0.75 }),
    // Lamp-lit passage seen through the open gate.
    passage: stdMat({ color: '#21160c', roughness: 1, emissive: '#ffb866', emissiveIntensity: 0.85 }),
    window: stdMat({ color: '#17130f', roughness: 0.45, emissive: '#ffad4d', emissiveIntensity: 0 }),
    foliage: windTrees(stdMat({ color: '#ffffff', roughness: 0.95 }), air),
    garden: stdMat({ color: '#55683a', roughness: 0.95 }),
    water: rich ? movingWater(stdMat({ color: '#4d6b80', roughness: 0.08, metalness: 0.1 }), air, 0.9) : stdMat({ color: '#4d6b80', roughness: 0.12, metalness: 0.1 }),
    clothRed: windCloth(stdMat({ color: '#5e2026', roughness: 0.9, side: THREE.DoubleSide }), air),
    // House banners: crimson, old gold, and the grey and black of the north.
    clothSaffron: windCloth(stdMat({ color: '#7d6a3e', roughness: 0.9, side: THREE.DoubleSide }), air),
    clothIndigo: windCloth(stdMat({ color: '#2b2f37', roughness: 0.9, side: THREE.DoubleSide }), air),
    ember: new THREE.MeshBasicMaterial({ color: '#ff9a3c' }),
  };

  // ---------------------------------------------------------------- geometry kit
  const archShape = new THREE.Shape();
  archShape.moveTo(-0.5, 0);
  archShape.lineTo(0.5, 0);
  archShape.lineTo(0.5, 0.6);
  archShape.absarc(0, 0.6, 0.5, 0, Math.PI, false);
  archShape.lineTo(-0.5, 0);
  const arch = new THREE.ExtrudeGeometry(archShape, { depth: 1, bevelEnabled: false, curveSegments: 10 });
  arch.translate(0, 0, -0.5);
  arch.scale(1, 1 / 1.1, 1);

  // A slate spire: a steep cone with a slight flare at the eaves.
  const spireProfile = [
    [0, 0], [1.06, 0], [1.0, 0.08], [0.78, 0.42], [0.52, 0.82], [0.26, 1.2], [0.06, 1.48], [0, 1.52],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  // A rounded bowl (cauldrons, braziers).
  const domeProfile = [
    [0.0, 0], [1.0, 0], [1.08, 0.22], [1.06, 0.48], [0.92, 0.78], [0.68, 1.06], [0.4, 1.28], [0.16, 1.44], [0.05, 1.52], [0, 1.56],
  ].map(([x, y]) => new THREE.Vector2(x, y));

  const G = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 28),
    dome: new THREE.LatheGeometry(spireProfile, 20),
    bowl: new THREE.LatheGeometry(domeProfile, 28),
    arch,
    leaf: (() => {
      const g = new THREE.IcosahedronGeometry(1, 2);
      const rand = prng(5);
      const pos = g.attributes.position;
      const seen = new Map<string, number>();
      for (let i = 0; i < pos.count; i += 1) {
        const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
        const k = seen.get(key) ?? 0.82 + rand() * 0.32;
        seen.set(key, k);
        pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
      }
      g.computeVertexNormals();
      return g;
    })(),
  };

  const world = new THREE.Group();
  scene.add(world);

  function add(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, cast = true) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    world.add(mesh);
    return mesh;
  }
  /** Box standing on y (its base), centred on x/z. */
  const box = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, rotY = 0) => {
    const mesh = add(G.box, m, x, y + h / 2, z, w, h, d);
    mesh.rotation.y = rotY;
    return mesh;
  };
  const cyl = (m: THREE.Material, x: number, y: number, z: number, r: number, h: number, rTop = r) => {
    const g = rTop === r ? G.cyl : new THREE.CylinderGeometry(rTop / r, 1, 1, 28);
    return add(g, m, x, y + h / 2, z, r, h, r);
  };
  const dome = (x: number, y: number, z: number, r: number) => {
    add(G.dome, M.dome, x, y, z, r, r, r);
    cyl(M.iron, x, y + r * 1.48, z, 0.03 * r + 0.03, 0.3 * r + 0.3);
  };

  /** Arched openings in a row along x (facing +z) or along z (facing +x). */
  function openings(material: THREE.Material, x: number, y: number, z: number, count: number, spacing: number, w = 0.9, h = 1.7, axis: 'x' | 'z' = 'x') {
    for (let i = 0; i < count; i += 1) {
      const off = (i - (count - 1) / 2) * spacing;
      const m = add(G.arch, material, axis === 'x' ? x + off : x, y, axis === 'x' ? z : z + off, w, h, 0.35, false);
      if (axis === 'z') m.rotation.y = Math.PI / 2;
    }
  }
  const windows = (x: number, y: number, z: number, count: number, spacing: number, w?: number, h?: number, axis?: 'x' | 'z') =>
    openings(M.window, x, y, z, count, spacing, w, h, axis);

  /** A flag, curved as if caught in a light breeze; windCloth ripples it when the fort may move. */
  const clothGeo = (() => {
    const g = new THREE.PlaneGeometry(2.6, 1.5, 12, 4);
    const pos = g.attributes.position;
    const free = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i += 1) {
      const u = (pos.getX(i) + 1.3) / 2.6;
      free[i] = u;
      pos.setZ(i, Math.sin(u * Math.PI * 1.6) * 0.28 * u);
      pos.setY(i, pos.getY(i) - u * u * 0.25);
    }
    g.setAttribute('aWind', new THREE.BufferAttribute(free, 1));
    g.translate(1.3, 0, 0);
    g.computeVertexNormals();
    return g;
  })();
  function flag(x: number, y: number, z: number, cloth: THREE.Material = M.clothSaffron) {
    cyl(M.wood, x, y, z, 0.09, 4.6);
    add(clothGeo, cloth, x, y + 3.8, z, 1, 1, 1);
  }

  /** An open round turret: a stone drum on corbels with a crenellated parapet, as on Doune's corners. */
  function turret(x: number, y: number, z: number, s = 1) {
    cyl(M.stone, x, y, z, 1.4 * s, 2.3 * s);
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * Math.PI * 2;
      box(M.stoneDark, x + Math.cos(a) * 1.5 * s, y + 2.05 * s, z + Math.sin(a) * 1.5 * s, 0.26 * s, 0.5 * s, 0.4 * s, -a);
    }
    cyl(M.stone, x, y + 2.3 * s, z, 1.66 * s, 0.7 * s);
    for (let k = 0; k < 10; k += 1) {
      if (k % 2) continue;
      const a = (k / 10) * Math.PI * 2;
      box(M.stone, x + Math.cos(a) * 1.5 * s, y + 2.95 * s, z + Math.sin(a) * 1.5 * s, 0.62 * s, 0.55 * s, 0.36 * s, -a);
    }
  }

  // ---------------------------------------------------------------- sky and light
  const sky = own(new Sky());
  sky.scale.setScalar(2000);
  const skyU = sky.material.uniforms;
  skyU.rayleigh.value = 1.35;
  skyU.mieCoefficient.value = 0.009;
  skyU.mieDirectionalG.value = 0.86;
  (skyU.mieColor.value as THREE.Color).setRGB(0.95, 0.93, 0.88);
  skyU.cloudCoverage.value = 0.32;
  skyU.cloudDensity.value = 0.45;
  // Clouds drift with the wind's clock, about half a degree a second overhead.
  skyU.cloudSpeed.value = 0.000008;
  skyU.time = air.uWind;
  const cast: SkyCast = { uVeilColor: { value: fog.color }, uVeil: { value: 0 }, uGlow: { value: 0 } };
  castSky(sky, cast);
  if (rich) Object.assign(skyU, grade);
  (skyU.sunPosition.value as THREE.Vector3).copy(SUN_DIR);
  scene.add(sky);

  // Night: a deep blue dome with stars and the moon.
  const nightSky = new THREE.Mesh(
    new THREE.SphereGeometry(1800, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      transparent: true,
      fog: false,
      uniforms: { uAlpha: { value: 1 }, uDusk: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader:
        'uniform float uAlpha; uniform float uDusk; varying vec3 vDir; void main(){ float h = vDir.y;' +
        ' vec3 top = vec3(0.012, 0.022, 0.06); vec3 hor = vec3(0.07, 0.11, 0.22); vec3 low = vec3(0.03, 0.045, 0.09);' +
        ' vec3 c = h > 0.0 ? mix(hor, top, pow(smoothstep(0.0, 0.7, h), 0.8)) : low;' +
        // The last light along the hills after sunset, and the first before sunrise.
        ' c = mix(c, vec3(0.4, 0.19, 0.2), uDusk * 0.8 * exp(-max(h, 0.0) * 6.0)); gl_FragColor = vec4(c, uAlpha); }',
    }),
  );
  nightSky.renderOrder = 0;
  scene.add(nightSky);
  const stars = (() => {
    const rand = prng(7);
    const pts: number[] = [];
    for (let i = 0; i < 1400; i += 1) {
      const theta = rand() * Math.PI * 2;
      const y = 0.06 + rand() * 0.94;
      const r = Math.sqrt(1 - y * y);
      pts.push(Math.cos(theta) * r * 1500, y * 1500, Math.sin(theta) * r * 1500);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fff7e6', size: 1.6, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, opacity: 0.9 }));
  })();
  stars.renderOrder = 1;
  scene.add(stars);
  // The moon's disc, drawn in its real phase: lit fraction and which side is lit.
  const moonMat = new THREE.ShaderMaterial({
    uniforms: { uLit: { value: 1 }, uWaxing: { value: 1 }, uOpacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform float uLit; uniform float uWaxing; uniform float uOpacity; varying vec2 vUv;',
      'float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
      'void main() {',
      '  vec2 p = vUv * 2.0 - 1.0;',
      '  if (dot(p, p) > 1.0) discard;',
      '  float h = sqrt(max(0.0, 1.0 - p.y * p.y));',
      '  float x = uWaxing > 0.5 ? p.x : -p.x;',
      '  float lit = smoothstep(-0.035, 0.035, x - (1.0 - 2.0 * uLit) * h);',
      // Maria: a few darker seas, broadly where they sit on the real moon.
      '  float seas = smoothstep(0.32, 0.0, length(p - vec2(-0.22, 0.28))) * 0.22 + smoothstep(0.26, 0.0, length(p - vec2(0.18, 0.1))) * 0.18 + smoothstep(0.22, 0.0, length(p - vec2(-0.05, -0.32))) * 0.14;',
      '  vec3 face = vec3(0.96, 0.93, 0.85) * (1.0 - seas) * (0.94 + 0.06 * hash(floor(p * 40.0)));',
      '  vec3 col = mix(vec3(0.11, 0.13, 0.19), face, lit);',
      '  gl_FragColor = vec4(col, uOpacity * mix(0.18, 1.0, lit));',
      '}',
    ].join('\n'),
  });
  const moon = new THREE.Mesh(new THREE.CircleGeometry(28, 48), moonMat);
  moon.position.copy(MOON_DIR).multiplyScalar(1480);
  moon.lookAt(0, 0, 0);
  const moonHaloMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0.45 } },
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform float uOpacity; varying vec2 vUv;',
      'void main() {',
      '  float d = length(vUv * 2.0 - 1.0);',
      '  if (d > 1.0) discard;',
      '  float glow = pow(max(0.0, 1.0 - d), 2.4);',
      '  gl_FragColor = vec4(vec3(0.76, 0.85, 1.0), glow * uOpacity);',
      '}',
    ].join('\n'),
  });
  const moonHalo = new THREE.Mesh(new THREE.CircleGeometry(72, 48), moonHaloMat);
  moonHalo.position.copy(MOON_DIR).multiplyScalar(1490);
  moonHalo.lookAt(0, 0, 0);
  const moonVec = new THREE.Vector3();
  moonHalo.renderOrder = 2;
  moon.renderOrder = 3;
  scene.add(moonHalo, moon);

  // Sun disc + warm solar corona visible in the sky dome by day and twilight.
  const sunDiscMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#fff5d6') }, uOpacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;',
      'void main() {',
      '  float d = length(vUv * 2.0 - 1.0);',
      '  if (d > 1.0) discard;',
      '  float edge = 1.0 - smoothstep(0.72, 1.0, d);',
      '  gl_FragColor = vec4(uColor, edge * uOpacity);',
      '}',
    ].join('\n'),
  });
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(24, 48), sunDiscMat);
  const sunHaloMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#ffd382') }, uOpacity: { value: 0.65 } },
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;',
      'void main() {',
      '  float d = length(vUv * 2.0 - 1.0);',
      '  if (d > 1.0) discard;',
      '  float glow = pow(max(0.0, 1.0 - d), 2.3);',
      '  gl_FragColor = vec4(uColor, glow * uOpacity);',
      '}',
    ].join('\n'),
  });
  const sunHalo = new THREE.Mesh(new THREE.CircleGeometry(108, 48), sunHaloMat);
  sunHalo.renderOrder = 2;
  sunDisc.renderOrder = 3;
  scene.add(sunHalo, sunDisc);

  // Image-based light from each sky, so shaded sides pick up the sky's colour.
  if (await stop()) return null;
  const pmrem = own(new THREE.PMREMGenerator(renderer));
  const dayEnvScene = new THREE.Scene();
  const envSky = own(new Sky());
  envSky.scale.setScalar(50);
  castSky(envSky, cast);
  dayEnvScene.add(envSky);
  let dayEnv: THREE.WebGLRenderTarget | null = null;
  own({ dispose: () => dayEnv?.dispose() });
  /** The sun and weather that dayEnv was made for. */
  let baked: { elevation: number; azimuth: number; look: Look } | null = null;
  /** Makes the light that shaded sides pick up from the sky as it is now: warm at sunset, grey in the rain. */
  function bakeDayLight(elevation: number, azimuth: number, look: Look) {
    if (baked && baked.look === look && Math.abs(baked.elevation - elevation) < 2 && Math.abs(baked.azimuth - azimuth) < 6) return;
    baked = { elevation, azimuth, look };
    for (const key of Object.keys(skyU)) {
      // r188 replaces turbidity with mieCoefficient (already set above).
      if (key === 'turbidity' || key === 'noiseMap' || key in cast || key in grade) continue;
      const value = skyU[key].value;
      if (value && typeof value === 'object' && 'clone' in value) envSky.material.uniforms[key].value = (value as THREE.Vector3).clone();
      else envSky.material.uniforms[key].value = value;
    }
    envSky.material.uniforms.showSunDisc.value = 0;
    const old = dayEnv;
    dayEnv = pmrem.fromScene(dayEnvScene, 0.04, 0.1, 200);
    old?.dispose();
  }
  if (await stop()) return null;
  const nightEnvScene = new THREE.Scene();
  const nightEnvMat = (nightSky.material as THREE.ShaderMaterial).clone();
  nightEnvMat.transparent = false;
  const nightEnvSphere = new THREE.Mesh(new THREE.SphereGeometry(50, 16, 8), nightEnvMat);
  nightEnvScene.add(nightEnvSphere);
  const nightEnv = own(pmrem.fromScene(nightEnvScene, 0.04, 0.1, 200));
  // Dispose the night's baking-only scene immediately to free mobile GPU/JS RAM.
  nightEnvSphere.geometry.dispose();
  nightEnvMat.dispose();

  const sun = new THREE.DirectionalLight(LOOK.day.light, LOOK.day.intensity);
  sun.castShadow = !lowPower;
  const shadowSize = lowPower ? 512 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 20, far: 600 });
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.35;
  sun.shadow.radius = 3;
  sun.target.position.set(0, 8, 10);
  const moonHemi = new THREE.HemisphereLight('#8aa8de', '#1e2b48', 0);
  scene.add(sun, sun.target, moonHemi);

  if (await stop()) return null;

  // ---------------------------------------------------------------- desert floor and the rock plateau
  {
    const ground = new THREE.PlaneGeometry(3400, 3400, rich ? 190 : 120, rich ? 190 : 120);
    ground.rotateX(-Math.PI / 2);
    const pos = ground.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i += 1) {
      // Finer ground has its lines close together near the town and far apart by the horizon.
      const x = rich ? crowd(pos.getX(i) / 1700) * 1700 : pos.getX(i);
      const z = rich ? crowd(pos.getZ(i) / 1700) * 1700 : pos.getZ(i);
      const d = Math.hypot(x, z - 30);
      const ramp = Math.min(1, Math.max(0, (d - 200) / 220));
      const dune = (Math.sin(x * 0.011 + Math.cos(z * 0.004) * 2) * 0.6 + Math.cos(z * 0.015 + x * 0.003) * 0.4) * 14 + Math.sin(x * 0.05) * Math.cos(z * 0.045) * 2;
      // Mountains rising on the horizon, layer behind layer: pine forest on the lower slopes, bare rock above, snow on the peaks.
      const far = Math.min(1, Math.max(0, (d - 380) / 520));
      const ridge = (1 - Math.abs(Math.sin(x * 0.0042 + Math.sin(z * 0.0031) * 1.7))) ** 2 * 0.65 + (Math.sin(x * 0.0021 + z * 0.0017) * 0.5 + 0.5) * 0.35;
      const crag = Math.sin(x * 0.019 + z * 0.013) * Math.cos(z * 0.021 - x * 0.007);
      const hill = (ridge * 165 + crag * 18) * far * far;
      if (rich) pos.setXYZ(i, x, fineGround(x, z, dune * ramp + hill, hill), z);
      else pos.setY(i, dune * ramp + hill);
      // Heath and pasture on the flats with darker gorse and bracken, pine forest up the
      // lower slopes, bare grey rock above the tree line, and snow on the highest peaks.
      const heath = Math.max(0, Math.sin(x * 0.013) * Math.cos(z * 0.011) + Math.sin((x + z) * 0.004)) * 0.35 * Math.min(1, d / 260);
      let c = [0.86 - heath * 0.2, 0.9 - heath * 0.16, 0.66 - heath * 0.14];
      const forest = Math.min(1, hill / 18) * (1 - Math.min(1, Math.max(0, (hill - 70) / 30)));
      c = c.map((v, k) => v + ([0.36, 0.44, 0.34][k] - v) * forest);
      const rock = Math.min(1, Math.max(0, (hill - 65) / 35));
      c = c.map((v, k) => v + ([0.7, 0.7, 0.72][k] - v) * rock);
      const snow = Math.min(1, Math.max(0, (hill - 120 - crag * 8) / 20));
      c = c.map((v, k) => v + ([1.55, 1.58, 1.62][k] - v) * snow);
      colors.push(c[0], c[1], c[2]);
    }
    ground.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    ground.computeVertexNormals();
    const mesh = new THREE.Mesh(ground, M.ground);
    mesh.receiveShadow = true;
    world.add(mesh);

    if (rich) {
      const loch = new THREE.Mesh(new THREE.CircleGeometry(1, 48), movingWater(stdMat({ color: '#1d3038', roughness: 0.1, metalness: 0.1, envMapIntensity: 0.8 }), air, 9));
      loch.rotation.x = -Math.PI / 2;
      loch.position.set(LOCH.x, LOCH.level, LOCH.z);
      // Out to where the bank is well above the water, whichever way the shore wanders.
      loch.scale.set(LOCH.rx * 1.35, LOCH.rz * 1.35, 1);
      loch.name = 'loch';
      world.add(loch);
    }

    // Plateau: the wall outline grown outwards, sampled finely so its cliffs can be broken up.
    const rand = prng(3);
    const raw = WALL.map(([x, z]) => [x * 1.24 + (rand() - 0.5) * 3, -8 + (z + 8) * 1.24 + (rand() - 0.5) * 3]);
    raw.unshift([0, -8 + 34 * 1.24]);
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < raw.length; i += 1) {
      const [ax, az] = raw[i];
      const [bx, bz] = raw[(i + 1) % raw.length];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (rich ? 1.3 : 2.2)));
      for (let s = 0; s < steps; s += 1) {
        const t = s / steps;
        pts.push(new THREE.Vector2(ax + (bx - ax) * t, -(az + (bz - az) * t)));
      }
    }
    const rock = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
      depth: TOP - 3, steps: rich ? 11 : 6, bevelEnabled: true, bevelThickness: 3, bevelSize: 6, bevelSegments: 3, curveSegments: 1,
    });
    rock.rotateX(-Math.PI / 2);
    const rp = rock.attributes.position;
    for (let i = 0; i < rp.count; i += 1) {
      const x = rp.getX(i);
      const y = rp.getY(i);
      const z = rp.getZ(i);
      const fade = Math.min(1, Math.max(0, (TOP - 1.2 - y) / 3));
      if (fade <= 0) continue;
      const n =
        Math.sin(x * 0.33 + y * 0.52) * 0.5 +
        Math.sin(z * 0.41 - y * 0.37) * 0.5 +
        Math.sin((x + z) * 0.93 + y * 1.3) * 0.28 +
        Math.sin(y * 1.7) * 0.4 +
        // Ledges and clefts, too small for the coarser cliff to show.
        (rich ? Math.sin(x * 1.9 + z * 1.4 + Math.sin(y * 1.1) * 2) * 0.2 + Math.abs(Math.sin(y * 2.6 + (x - z) * 0.21)) * 0.3 - 0.15 : 0);
      const r = Math.hypot(x, z + 8) || 1;
      const push = n * 1.9 * fade;
      rp.setXYZ(i, x + (x / r) * push, y + Math.sin(x * 1.3 + z * 0.7) * 0.35 * fade, z + ((z + 8) / r) * push);
    }
    rock.computeVertexNormals();
    const rockMesh = new THREE.Mesh(rock, M.rock);
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;
    world.add(rockMesh);

    // Paved courtyard inside the walls.
    const floor = new THREE.ShapeGeometry(new THREE.Shape(WALL.map(([x, z]) => new THREE.Vector2(x, -z))));
    floor.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floor, M.paving);
    floorMesh.position.y = TOP + 0.05;
    floorMesh.receiveShadow = true;
    world.add(floorMesh);
  }

  if (await stop()) return null;

  // ---------------------------------------------------------------- walls, bastions, battlements
  {
    const WALL_H = 5.5;
    const BASE_T = 2.7; // wall thickness at the foot
    const TOP_T = 2.0; // and at the walk: the curtain walls lean in (batter) as they rise
    // A box whose top face is narrower in depth than its base, so the wall slopes inward.
    const battered = (() => {
      const g = new THREE.BoxGeometry(1, 1, 1);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i += 1) if (pos.getY(i) > 0) pos.setZ(i, pos.getZ(i) * (TOP_T / BASE_T));
      g.computeVertexNormals();
      return g;
    })();
    // Square merlons with a cap stone, as on the castles of the north.
    const merlon = new THREE.BoxGeometry(1, 1, 1);
    const merlonSpots: THREE.Matrix4[] = [];
    const slits: THREE.Matrix4[] = [];
    const corbels: THREE.Matrix4[] = [];
    const inner: THREE.Matrix4[] = [];
    const tmp = new THREE.Object3D();
    const along = (x1: number, z1: number, x2: number, z2: number, t: number, side: number, out: number) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const nx = -(z2 - z1) / len;
      const nz = (x2 - x1) / len;
      return [x1 + (x2 - x1) * t + nx * out * side, z1 + (z2 - z1) * t + nz * out * side] as const;
    };
    for (let i = 0; i < WALL.length - 1; i += 1) {
      const [x1, z1] = WALL[i];
      const [x2, z2] = WALL[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      const angle = -Math.atan2(z2 - z1, x2 - x1);
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      // Footing, the battered wall, then a projecting coping for the wall walk.
      box(M.stoneDark, cx, TOP - 0.5, cz, len, 1.6, BASE_T + 0.8, angle);
      add(battered, M.wallStone, cx, TOP + WALL_H / 2, cz, len, WALL_H, BASE_T).rotation.y = angle;
      box(M.trim, cx, TOP + WALL_H, cz, len, 0.35, TOP_T + 0.45, angle);
      // `along` with side 1 points into the fort; merlons stand on the outer edge of the walk.
      const count = Math.floor(len / 1.6);
      for (let k = 0; k <= count; k += 1) {
        const t = k / count;
        const [mx, mz] = along(x1, z1, x2, z2, t, -1, TOP_T / 2 - 0.25);
        tmp.position.set(mx, TOP + WALL_H + 0.35 + 0.65, mz);
        tmp.rotation.set(0, angle, 0);
        tmp.scale.set(0.8, 1.3, 0.5);
        tmp.updateMatrix();
        merlonSpots.push(tmp.matrix.clone());
      }
      // A knee-high parapet along the inner edge.
      {
        const [px, pz] = along(x1, z1, x2, z2, 0.5, 1, TOP_T / 2 - 0.15);
        tmp.position.set(px, TOP + WALL_H + 0.35 + 0.35, pz);
        tmp.rotation.set(0, angle, 0);
        tmp.scale.set(len, 0.7, 0.3);
        tmp.updateMatrix();
        inner.push(tmp.matrix.clone());
      }
      // Stone brackets carrying the coping, and arrow slits on both faces.
      const brackets = Math.floor(len / 1.1);
      for (let k = 1; k < brackets; k += 1) {
        const t = k / brackets;
        for (const side of [1, -1]) {
          const [bx, bz] = along(x1, z1, x2, z2, t, side, TOP_T / 2 + 0.12);
          tmp.position.set(bx, TOP + WALL_H - 0.28, bz);
          tmp.rotation.set(0, angle, 0);
          tmp.scale.set(0.22, 0.42, 0.34);
          tmp.updateMatrix();
          corbels.push(tmp.matrix.clone());
        }
      }
      if (!lowPower) {
        const loops = Math.floor(len / 3.4);
        for (let k = 1; k < loops; k += 1) {
          const t = k / loops;
          for (const side of [1, -1]) {
            const y = 2.9;
            const f = y / WALL_H;
            const half = (BASE_T * (1 - f) + TOP_T * f) / 2;
            const [sx, sz] = along(x1, z1, x2, z2, t, side, half - 0.02);
            tmp.position.set(sx, TOP + y, sz);
            tmp.rotation.set(0, angle, 0);
            tmp.scale.set(0.16, 1.15, 0.12);
            tmp.updateMatrix();
            slits.push(tmp.matrix.clone());
          }
        }
      }
    }
    for (const [x, z] of WALL) {
      // Bastion: a stone footing, a tapered drum with two string courses, then the crown.
      cyl(M.stoneDark, x, TOP - 2.4, z, 3.75, 1.6, 3.6);
      cyl(M.stoneDark, x, TOP - 2, z, 3.4, 11, 2.9);
      cyl(M.trim, x, TOP + 2.6, z, 3.27, 0.22);
      cyl(M.trim, x, TOP + 6.2, z, 3.12, 0.22);
      cyl(M.trim, x, TOP + 9, z, 3.15, 0.4);
      for (let k = 0; k < 12; k += 1) {
        const a = (k / 12) * Math.PI * 2;
        tmp.position.set(x + Math.cos(a) * 2.88, TOP + 9.4 + 0.65, z + Math.sin(a) * 2.88);
        tmp.rotation.set(0, -a + Math.PI / 2, 0);
        tmp.scale.set(0.95, 1.3, 0.45);
        tmp.updateMatrix();
        merlonSpots.push(tmp.matrix.clone());
        const b = a + Math.PI / 12;
        tmp.position.set(x + Math.cos(b) * 3.2, TOP + 8.75, z + Math.sin(b) * 3.2);
        tmp.rotation.set(0, -b + Math.PI / 2, 0);
        tmp.scale.set(0.24, 0.45, 0.36);
        tmp.updateMatrix();
        corbels.push(tmp.matrix.clone());
        if (!lowPower && k % 3 === 0) {
          tmp.position.set(x + Math.cos(b) * 3.08, TOP + 4.4, z + Math.sin(b) * 3.08);
          tmp.rotation.set(0, -b + Math.PI / 2, 0);
          tmp.scale.set(0.16, 1.2, 0.14);
          tmp.updateMatrix();
          slits.push(tmp.matrix.clone());
        }
      }
    }
    const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], shadow = true) => {
      if (!list.length) return;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      world.add(mesh);
    };
    instanced(merlon, M.wallStone, merlonSpots);
    instanced(G.box, M.wallStone, inner);
    instanced(G.box, M.trim, corbels);
    instanced(G.box, new THREE.MeshStandardMaterial({ color: '#1d150e', roughness: 1 }), slits, false);
  }

  if (await stop()) return null;

  // ---------------------------------------------------------------- the parts of the fort
  const brazierLights: THREE.PointLight[] = [];
  const embers: THREE.Mesh[] = [];
  const gateLeaves: THREE.Group[] = [];

  // Main gate (My JIIT)
  {
    const z = 26;
    for (const x of [-6.5, 6.5]) {
      cyl(M.stoneDark, x, TOP - 1, z, 3.6, 14, 3.1);
      cyl(M.trim, x, TOP + 13, z, 3.4, 0.5);
      turret(x, TOP + 13.5, z, 0.95);
      windows(x, TOP + 7, z + 3.15, 1, 0, 0.9, 1.8);
    }
    box(M.stone, 0, TOP, z, 9.6, 11, 4.8);
    box(M.trim, 0, TOP + 11, z, 10.4, 0.6, 5.4);
    openings(M.trim, 0, TOP, z + 2.3, 1, 0, 5.6, 8.6);
    // Lamp-lit passage, then two studded wooden leaves hinged at the jambs.
    // They swing open as the landing page scrolls towards the gate.
    openings(M.passage, 0, TOP, z + 2.45, 1, 0, 4.6, 7.6);
    for (const side of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(side * 2.3, TOP, z + 2.75);
      hinge.userData.side = side;
      const leaf = new THREE.Mesh(G.box, M.wood);
      leaf.scale.set(2.3, 6.3, 0.3);
      leaf.position.set(-side * 1.15, 3.15, 0);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      hinge.add(leaf);
      for (const y of [1.2, 3.15, 5.1]) {
        const band = new THREE.Mesh(G.box, M.iron);
        band.scale.set(2.2, 0.2, 0.08);
        band.position.set(-side * 1.15, y, 0.18);
        hinge.add(band);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 20), M.brass);
      ring.position.set(-side * 0.45, 3.0, 0.24);
      hinge.add(ring);
      world.add(hinge);
      gateLeaves.push(hinge);
    }
    windows(0, TOP + 8.8, z + 2.45, 3, 2.2, 0.8, 1.4);
    for (let i = 0; i < 3; i += 1) turret(-3 + i * 3, TOP + 11.6, z, 0.62);
    flag(-6.5, TOP + 18.5, z, M.clothSaffron);
    flag(6.5, TOP + 18.5, z, M.clothRed);
  }

  // Sundial court (Timetable): a masonry sundial in the style of the old observatories
  {
    const x = -22;
    const z = 10;
    box(M.trim, x, TOP, z, 16, 0.8, 11);
    const tri = new THREE.Shape([new THREE.Vector2(-6, 0), new THREE.Vector2(6, 0), new THREE.Vector2(6, 10)]);
    const gnomon = add(new THREE.ExtrudeGeometry(tri, { depth: 2.4, bevelEnabled: false }), M.stone, x - 1.2, TOP + 0.8, z + 1.2, 1, 1, 1);
    gnomon.rotation.y = Math.PI / 2;
    for (const side of [-1, 1]) {
      const quadrant = add(new THREE.TorusGeometry(5.2, 0.5, 8, 32, Math.PI), M.trim, x + side * 4.4, TOP + 0.8, z, 1, 1, 1);
      quadrant.rotation.set(Math.PI, Math.PI / 2, 0);
    }
  }

  // Royal kitchen (Mess menu)
  {
    const x = -32;
    const z = -6;
    box(M.stone, x, TOP, z, 10, 6, 8);
    box(M.trim, x, TOP + 6, z, 10.8, 0.5, 8.8);
    box(M.stoneDark, x + 3, TOP + 6.5, z - 2, 1.8, 4.5, 1.8);
    box(M.trim, x + 3, TOP + 11, z - 2, 2.2, 0.4, 2.2);
    windows(x, TOP + 1.6, z + 4.05, 3, 3, 1, 2);
    add(G.bowl, M.brass, x + 7.5, TOP + 1.6, z + 5, 1.4, -1, 1.4);
  }

  // Records hall (Academics)
  {
    const x = -14;
    const z = -14;
    box(M.stone, x, TOP, z, 18, 7, 7);
    box(M.trim, x, TOP + 7, z, 19, 0.6, 8);
    openings(M.trim, x, TOP, z + 3.5, 5, 3.2, 2.2, 4.8);
    windows(x, TOP, z + 3.62, 5, 3.2, 1.6, 4.2);
    turret(x, TOP + 7.6, z, 1.2);
    turret(x - 7, TOP + 7.6, z, 0.85);
    turret(x + 7, TOP + 7.6, z, 0.85);
  }

  // Library tower (Study Vault)
  {
    const x = 4;
    const z = -2;
    cyl(M.stone, x, TOP, z, 3.7, 18, 3.0);
    cyl(M.trim, x, TOP + 12, z, 4.2, 0.6);
    cyl(M.trim, x, TOP + 18, z, 3.7, 0.6);
    windows(x, TOP + 3, z + 3.45, 1, 0, 1.2, 2.6);
    windows(x, TOP + 14, z + 3.1, 1, 0, 1, 2);
    turret(x, TOP + 18.6, z, 1.45);
    flag(x, TOP + 24.6, z, M.clothIndigo);
  }

  // Watchtower (Exams), with a brazier that burns at night
  {
    const x = 24;
    const z = -16;
    const tower = add(new THREE.CylinderGeometry(2.6, 3.6, 22, 4), M.stoneDark, x, TOP + 11, z, 1, 1, 1);
    tower.rotation.y = Math.PI / 4;
    box(M.trim, x, TOP + 16, z, 7.2, 0.8, 7.2);
    box(M.stone, x, TOP + 22, z, 6, 1.2, 6);
    for (const [dx, dz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) box(M.stone, x + dx, TOP + 23.2, z + dz, 1, 1.4, 1);
    windows(x, TOP + 7, z + 2.9, 1, 0, 1, 2.2);
    add(G.bowl, M.brass, x, TOP + 23.7, z, 1.2, -0.7, 1.2);
    embers.push(add(new THREE.SphereGeometry(0.9, 16, 8), M.ember, x, TOP + 23.9, z, 1, 0.45, 1, false));
    const glow = new THREE.PointLight('#ff9d47', 0, 80, 1.7);
    glow.position.set(x, TOP + 25.5, z);
    brazierLights.push(glow);
    scene.add(glow);
  }

  // Armoury (Careers)
  {
    const x = 30;
    const z = 6;
    box(M.stoneDark, x, TOP, z, 10, 6.5, 8);
    box(M.trim, x, TOP + 6.5, z, 10.8, 0.5, 8.8);
    const shield = add(G.cyl, M.brass, x + 1.6, TOP + 4, z + 4.15, 1.3, 0.25, 1.3);
    shield.rotation.x = Math.PI / 2;
    openings(M.wood, x - 2.6, TOP, z + 4.05, 1, 0, 2.2, 3.6);
  }

  // Courtyard garden (Community)
  {
    const x = 14;
    const z = 12;
    for (const [dx, dz, w, d] of [[0, -6, 12, 0.6], [0, 6, 12, 0.6], [-6, 0, 0.6, 12], [6, 0, 0.6, 12]]) box(M.trim, x + dx, TOP, z + dz, w, 0.9, d);
    cyl(M.trim, x, TOP, z, 2.3, 0.7);
    cyl(M.water, x, TOP + 0.35, z, 1.9, 0.45);
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
      cyl(M.wood, x + dx, TOP, z + dz, 0.22, 1.6);
      add(G.leaf, M.garden, x + dx, TOP + 2.8, z + dz, 1.7, 1.6, 1.7);
    }
  }

  // Darbar hall (Dashboard)
  {
    const x = 0;
    const z = -30;
    box(M.stone, x, TOP, z, 26, 10, 10);
    box(M.trim, x, TOP + 10, z, 27, 0.7, 11);
    box(M.stone, x, TOP + 10.7, z, 16, 4, 7);
    openings(M.trim, x, TOP, z + 5, 7, 3.4, 2.6, 7.2);
    windows(x, TOP, z + 5.12, 7, 3.4, 2, 6.4);
    dome(x, TOP + 14.7, z, 4.3);
    for (const dx of [-10, 10]) turret(x + dx, TOP + 10.7, z + 2, 1);
    flag(x - 13, TOP + 10.7, z, M.clothSaffron);
    flag(x + 13, TOP + 10.7, z, M.clothRed);
  }

  // Your chamber (Account)
  {
    const x = -26;
    const z = -26;
    box(M.stone, x, TOP, z, 7, 5.5, 7);
    box(M.trim, x, TOP + 5.5, z, 7.8, 0.45, 7.8);
    dome(x, TOP + 5.95, z, 2.7);
    windows(x, TOP + 1.4, z + 3.55, 2, 2.6, 1, 2);
  }

  // Road and ramp from the city up to the gate
  {
    const from = new THREE.Vector3(6, 0, 82);
    const to = new THREE.Vector3(0, TOP, 30);
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const ramp = add(G.box, M.paving, mid.x, mid.y, mid.z, 5, 0.8, from.distanceTo(to));
    ramp.lookAt(to.x, to.y + 0.4, to.z);
    box(M.paving, 6, 0, 130, 6, 0.2, 96);
  }

  // Bazaar (Campus), down in the city
  {
    const x = -34;
    const z = 52;
    cyl(M.paving, x, 0, z, 11, 0.25);
    const cloths = [M.clothSaffron, M.clothIndigo, M.clothRed];
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const sx = x + Math.cos(a) * 7;
      const sz = z + Math.sin(a) * 7;
      box(M.trim, sx, 0, sz, 3, 1.2, 2, -a);
      const awning = box(cloths[i % 3], sx, 2.6, sz, 3.6, 0.08, 2.6, -a);
      awning.rotation.x = 0.25;
      for (const off of [-1.4, 1.4]) box(M.wood, sx + Math.cos(a + Math.PI / 2) * off, 0, sz + Math.sin(a + Math.PI / 2) * off, 0.12, 2.6, 0.12);
    }
  }

  // Arena (Hackathons), down in the city
  {
    const x = 36;
    const z = 54;
    cyl(M.trim, x, 0, z, 13, 0.6);
    cyl(M.sand, x, 0.1, z, 10, 0.6);
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      cyl(M.stone, x + Math.cos(a) * 11.5, 0.6, z + Math.sin(a) * 11.5, 0.55, 6);
      if (i % 4 === 0) flag(x + Math.cos(a) * 11.5, 6.6, z + Math.sin(a) * 11.5, i % 8 === 0 ? M.clothSaffron : M.clothIndigo);
    }
  }

  if (await stop()) return null;

  // ---------------------------------------------------------------- the town below the castle
  const houseSpots: HouseSpot[] = [];
  /** Where pines stand and how wide they are, for the shade under them. */
  const treeSpots: Array<readonly [x: number, z: number, radius: number]> = [];
  let lampPool: THREE.MeshBasicMaterial | null = null;
  let lampHalo: THREE.PointsMaterial | null = null;
  {
    const rand = prng(11);
    // Weathered stone, daub and limewash in muted greys, ochres and browns.
    // The stone texture carries the masonry; tints shift each house towards grey granite,
    // buff sandstone, darker field stone or a limewashed front.
    const tints = ['#d9d6d0', '#cfc9bf', '#e0d6c4', '#bdb9b2', '#d4cdc0', '#c7bfb0', '#b3aea6', '#ece7dc', '#c9c0ae'];
    // Roofs: dark slate mostly, some old clay tile and a few thatched.
    const roofTints = ['#3d424a', '#353a41', '#454a52', '#393d43', '#5a4038', '#634639', '#55503f'];
    const washes = ['#cdb38c', '#c49c74', '#bf8f6e', '#cbb894', '#b7a283', '#c4a084', '#c9ab80', '#b3997b', '#d0bd9e', '#a99a86'];
    const spots: Array<{ m: THREE.Matrix4; c: THREE.Color; plaster?: boolean }> = [];
    const roofs: THREE.Matrix4[] = [];
    const gables: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
    /** A pitched roof on a house top, its ridge along the longer side. */
    const gable = (x: number, top: number, z: number, w: number, d: number, rot: number) => {
      const along = w > d;
      const pitch = Math.min(w, d) * (0.42 + rand() * 0.16);
      tmp.position.set(x, top, z);
      tmp.rotation.set(0, rot + (along ? Math.PI / 2 : 0), 0);
      tmp.scale.set((along ? d : w) + 0.6, pitch, (along ? w : d) + 0.5);
      tmp.updateMatrix();
      gables.push({ m: tmp.matrix.clone(), c: new THREE.Color(roofTints[Math.floor(rand() * roofTints.length)]).offsetHSL(0, 0, (rand() - 0.5) * 0.04) });
    };
    const tmp = new THREE.Object3D();
    let guard = 0;
    while (spots.length < (lowPower ? 650 : 1400) && guard < 24000) {
      guard += 1;
      const x = (rand() - 0.5) * 360;
      const z = -80 + rand() * 270;
      const inPlateau = (x / 62) ** 2 + ((z + 8) / 52) ** 2 < 1.1;
      const onRoad = Math.abs(x - 6) < 6 && z > 30;
      const inSquare = Math.hypot(x + 34, z - 52) < 14 || Math.hypot(x - 36, z - 54) < 16;
      if (inPlateau || onRoad || inSquare || Math.hypot(x, z - 40) > 190) continue;
      const w = 3.5 + rand() * 3.5;
      const d = 3.5 + rand() * 3.5;
      const near = Math.max(0, 1 - Math.hypot(x, z) / 160);
      const h = 4 * (1 + Math.floor(rand() * 2.2 + near)) + rand() * 0.6;
      const rot = Math.round(rand() * 3) * (Math.PI / 2) + (rand() - 0.5) * 0.2;
      tmp.position.set(x, h / 2, z);
      tmp.rotation.set(0, rot, 0);
      tmp.scale.set(w, h, d);
      tmp.updateMatrix();
      // About half the town is plastered and washed; the rest shows its stone.
      const plaster = rand() < 0.52;
      const tint = new THREE.Color(plaster ? washes[Math.floor(rand() * washes.length)] : tints[Math.floor(rand() * tints.length)]).offsetHSL((rand() - 0.5) * 0.01, 0, (rand() - 0.5) * 0.05);
      spots.push({ m: tmp.matrix.clone(), c: tint, plaster });
      houseSpots.push({ x, z, w, d, h, rot, tint });
      const house = houseSpots[houseSpots.length - 1];
      // Some houses step back for an upper room and terrace, as old city houses do.
      if (h < 9 && rand() < (lowPower ? 0.2 : 0.38)) {
        const uw = w * (0.48 + rand() * 0.22);
        const ud = d * (0.48 + rand() * 0.22);
        const uh = 3.3 + rand() * 0.4;
        const ox = (rand() < 0.5 ? -1 : 1) * (w - uw) / 2;
        const oz = (rand() < 0.5 ? -1 : 1) * (d - ud) / 2;
        const ux = x + ox * Math.cos(rot) + oz * Math.sin(rot);
        const uz = z - ox * Math.sin(rot) + oz * Math.cos(rot);
        tmp.position.set(ux, h + uh / 2, uz);
        tmp.scale.set(uw, uh, ud);
        tmp.updateMatrix();
        const upperPlaster = rand() < 0.6;
        const c = new THREE.Color(upperPlaster ? washes[Math.floor(rand() * washes.length)] : tints[Math.floor(rand() * tints.length)]).offsetHSL(0, 0, 0.02);
        spots.push({ m: tmp.matrix.clone(), c, plaster: upperPlaster });
        house.upper = true;
        houseSpots.push({ x: ux, z: uz, w: uw, d: ud, h: h + uh, rot, base: h, tint: c, roofed: true });
        gable(ux, h + uh, uz, uw, ud, rot);
      } else if (rand() < 0.78) {
        // Most houses are roofed; the rest keep a flat walled terrace.
        house.roofed = true;
        gable(x, h, z, w, d, rot);
      }
      if (!house.roofed && rand() < 0.4) {
        // A stair hut or water tank on the roof.
        const s = 1.2 + rand() * 1.2;
        tmp.position.set(x + (rand() - 0.5) * (w - s), h + s * 0.45, z + (rand() - 0.5) * (d - s));
        tmp.scale.set(s, s * 0.9, s);
        tmp.updateMatrix();
        roofs.push(tmp.matrix.clone());
      }
    }
    for (const [material, list] of [[M.house, spots.filter(s => !s.plaster)], [M.plastered, spots.filter(s => s.plaster)]] as const) {
      if (!list.length) continue;
      const houses = new THREE.InstancedMesh(G.box, material, list.length);
      list.forEach(({ m, c }, i) => {
        houses.setMatrixAt(i, m);
        houses.setColorAt(i, c);
      });
      houses.instanceMatrix.needsUpdate = true;
      houses.castShadow = true;
      houses.receiveShadow = true;
      world.add(houses);
    }

    if (await stop()) return null;
    // Street lamps: iron posts with lanterns along the road and round the two squares,
    // each throwing a warm pool of light on the paving after dark.
    const lampSpots: Array<[number, number]> = [];
    for (let z = 36; z < 176; z += 11) for (const side of [-1, 1]) lampSpots.push([6 + side * 4.2, z + (side > 0 ? 5.5 : 0)]);
    for (const [cx, cz, r, n] of [[-34, 52, 12.5, 8], [36, 54, 14.5, 8]] as const) {
      for (let i = 0; i < n; i += 1) lampSpots.push([cx + Math.cos((i / n) * Math.PI * 2 + 0.4) * r, cz + Math.sin((i / n) * Math.PI * 2 + 0.4) * r]);
    }
    const placed = lampSpots.filter(([x, z]) => !inHouse(houseSpots, x, z, 0.7));
    const postM: THREE.Matrix4[] = [];
    const lanternM: THREE.Matrix4[] = [];
    const poolM: THREE.Matrix4[] = [];
    for (const [x, z] of placed) {
      tmp.rotation.set(0, 0, 0);
      tmp.position.set(x, 1.7, z); tmp.scale.set(0.16, 3.4, 0.16); tmp.updateMatrix(); postM.push(tmp.matrix.clone());
      tmp.position.set(x, 3.65, z); tmp.scale.set(0.5, 0.62, 0.5); tmp.updateMatrix(); lanternM.push(tmp.matrix.clone());
      tmp.position.set(x, 0.08, z); tmp.rotation.set(-Math.PI / 2, 0, 0); tmp.scale.set(9, 9, 1); tmp.updateMatrix(); poolM.push(tmp.matrix.clone());
    }
    const fill = (mesh: THREE.InstancedMesh, list: THREE.Matrix4[]) => { list.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.instanceMatrix.needsUpdate = true; world.add(mesh); return mesh; };
    fill(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.6, 1, 1, 6), M.iron, Math.max(1, postM.length)), postM).castShadow = true;
    fill(new THREE.InstancedMesh(G.box, M.lamp, Math.max(1, lanternM.length)), lanternM);
    const glowTex = own(puffTexture());
    lampPool = new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffae55', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    fill(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), lampPool, Math.max(1, poolM.length)), poolM).renderOrder = 2;
    // A soft halo round each lantern, seen from afar.
    const halo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(placed.flatMap(([x, z]) => [x, 3.65, z]), 3));
    lampHalo = new THREE.PointsMaterial({ map: glowTex, color: '#ffbb66', size: 3.2, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    world.add(new THREE.Points(halo, lampHalo));
    // Gable roofs: a triangular prism one unit wide, high and deep, standing on its base.
    const prism = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]), { depth: 1, bevelEnabled: false });
    prism.translate(0, 0, -0.5);
    const roofMesh = new THREE.InstancedMesh(prism, triplanar(stdMat({ map: roofTexture(painter, Math.min(256, texSize)), roughness: 0.8 }), 3, { relief: 0.04 }), Math.max(1, gables.length));
    gables.forEach(({ m, c }, i) => {
      roofMesh.setMatrixAt(i, m);
      roofMesh.setColorAt(i, c);
    });
    roofMesh.count = gables.length;
    roofMesh.instanceMatrix.needsUpdate = true;
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    world.add(roofMesh);
    const huts = new THREE.InstancedMesh(G.box, M.dome, roofs.length);
    roofs.forEach((m, i) => huts.setMatrixAt(i, m));
    huts.instanceMatrix.needsUpdate = true;
    huts.castShadow = true;
    huts.receiveShadow = true;
    world.add(huts);

    const greens = ['#2c4030', '#324736', '#283b2c', '#3a4f39', '#33452f'];
    const trees: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
    const trunks: THREE.Matrix4[] = [];
    for (let i = 0; i < 220; i += 1) {
      const x = (rand() - 0.5) * 320;
      const z = -50 + rand() * 230;
      if ((x / 64) ** 2 + ((z + 8) / 54) ** 2 < 1.1 || (Math.abs(x - 6) < 7 && z > 30)) continue;
      if (houseSpots.length && inHouse(houseSpots, x, z, 0.6)) continue;
      const s = 1.6 + rand() * 1.6;
      const trunk = 1.3 + s * 0.7;
      const green = new THREE.Color(greens[Math.floor(rand() * greens.length)]);
      tmp.position.set(x, trunk / 2, z);
      tmp.rotation.set((rand() - 0.5) * 0.12, 0, (rand() - 0.5) * 0.12);
      tmp.scale.set(0.16 + s * 0.05, trunk, 0.16 + s * 0.05);
      tmp.updateMatrix();
      trunks.push(tmp.matrix.clone());
      treeSpots.push([x, z, s * 0.7]);
      // A pine: three tiers of boughs, narrowing to the top.
      const tall = s * (2.2 + rand() * 0.8);
      for (let k = 0; k < 3; k += 1) {
        const r = s * (0.95 - k * 0.24);
        const th = tall * (0.5 - k * 0.08);
        tmp.position.set(x, trunk * 0.55 + k * tall * 0.26 + th / 2, z);
        tmp.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI, (rand() - 0.5) * 0.06);
        tmp.scale.set(r, th, r);
        tmp.updateMatrix();
        trees.push({ m: tmp.matrix.clone(), c: green.clone().offsetHSL(0, 0, (rand() - 0.5) * 0.04 + k * 0.012) });
      }
    }
    const trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 1, 1, 6), M.wood, trunks.length);
    trunks.forEach((m, i) => trunkMesh.setMatrixAt(i, m));
    trunkMesh.instanceMatrix.needsUpdate = true;
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    world.add(trunkMesh);
    const treeMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 9), M.foliage, trees.length);
    trees.forEach(({ m, c }, i) => {
      treeMesh.setMatrixAt(i, m);
      treeMesh.setColorAt(i, c);
    });
    treeMesh.instanceMatrix.needsUpdate = true;
    treeMesh.castShadow = true;
    treeMesh.receiveShadow = true;
    world.add(treeMesh);
  }

  if (await stop()) return null;

  // ---------------------------------------------------------------- shade on the ground, smoke, shafts of light
  {
    const standing: Standing[] = houseSpots.map(({ x, z, w, d, h, rot }) => {
      const cos = Math.cos(rot) / 2;
      const sin = Math.sin(rot) / 2;
      return { height: h, outline: [[-w, -d], [w, -d], [w, d], [-w, d]].flatMap(([a, b]) => [x + a * cos + b * sin, z - a * sin + b * cos]) };
    });
    for (const [x, z, radius] of treeSpots) standing.push({ x, z, radius, height: radius * 4 });
    const corner = new THREE.Vector3();
    const bounds = new THREE.Box3();
    // Everything of the castle that stands on the plateau or in the squares, but not the ground itself.
    const flat: THREE.Material[] = [M.ground, M.rock, M.paving, M.sand];
    for (const child of world.children) {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || mesh.name === 'loch' || mesh instanceof THREE.InstancedMesh || flat.includes(mesh.material as THREE.Material)) continue;
      mesh.updateMatrixWorld();
      bounds.setFromObject(mesh);
      const foot = Math.min(Math.abs(bounds.min.y - TOP), Math.abs(bounds.min.y));
      if (bounds.max.y - bounds.min.y < 0.6 || (foot > 1.2 && !(bounds.min.y < TOP && bounds.max.y > TOP + 1))) continue;
      const box3 = mesh.geometry.boundingBox;
      if (!box3) continue;
      const height = bounds.max.y - (bounds.max.y > TOP + 0.5 ? TOP : 0);
      if (mesh.geometry.type === 'CylinderGeometry' || mesh.geometry.type === 'LatheGeometry') {
        standing.push({ x: mesh.position.x, z: mesh.position.z, radius: (bounds.max.x - bounds.min.x) / 2, height });
        continue;
      }
      const { min, max } = box3;
      standing.push({ height, outline: [[min.x, min.z], [max.x, min.z], [max.x, max.z], [min.x, max.z]].flatMap(([x, z]) => {
        corner.set(x, min.y, z).applyMatrix4(mesh.matrixWorld);
        return [corner.x, corner.z];
      }) });
    }
    air.uFootprints.value = own(bakeFootprints(standing, rich));
  }
  if (await stop()) return null;
  // The castle was put up stone by stone; join what shares a material, so it is drawn in a dozen calls and not hundreds.
  {
    const alike = new Map<string, THREE.Mesh[]>();
    for (const child of world.children) {
      const mesh = child as THREE.Mesh;
      // Not the flags, which ripple from where each one stands, nor the ground, which already is one piece.
      if (!mesh.isMesh || mesh instanceof THREE.InstancedMesh || mesh.geometry === clothGeo || embers.includes(mesh) || mesh.geometry.hasAttribute('color')) continue;
      const key = `${(mesh.material as THREE.Material).uuid} ${mesh.castShadow} ${mesh.receiveShadow}`;
      alike.set(key, [...(alike.get(key) ?? []), mesh]);
    }
    for (const meshes of alike.values()) {
      if (meshes.length < 2) continue;
      const { position, normal, index } = mergeShapes(meshes.map(mesh => {
        mesh.updateMatrix();
        const { attributes, index: corners } = mesh.geometry;
        return { position: attributes.position.array, normal: attributes.normal.array, index: corners?.array ?? null, matrix: mesh.matrix.elements };
      }));
      // No uv: the pictures are laid on from where the stone stands.
      const geometry = new THREE.BufferGeometry()
        .setAttribute('position', new THREE.BufferAttribute(position, 3))
        .setAttribute('normal', new THREE.BufferAttribute(normal, 3))
        .setIndex(new THREE.BufferAttribute(index, 1));
      const joined = new THREE.Mesh(geometry, meshes[0].material);
      joined.castShadow = meshes[0].castShadow;
      joined.receiveShadow = meshes[0].receiveShadow;
      world.remove(...meshes);
      world.add(joined);
    }
  }
  // Smoke from the royal kitchen and some town chimneys; sparks from the watchtower.
  const hearths = houseSpots.filter(h => h.roofed && Math.hypot(h.x, h.z - 60) < 90).filter((_, i) => i % 23 === 0).slice(0, lowPower ? 5 : 9);
  const smoke = buildSmoke([
    { x: -29, y: TOP + 11.4, z: -8 },
    { x: 24, y: TOP + 24.2, z: -16, sparks: true },
    ...hearths.map(h => ({ x: h.x, y: h.h + Math.min(h.w, h.d) * 0.45, z: h.z })),
  ], air);
  own(smoke.texture);
  world.add(smoke.mesh);
  const shafts = buildSunShafts(rich ? [
    // Long beams above the roofs and past the towers: a low sun would lay short ones along the street, out of sight.
    [-12, 15, 46, 11, 130], [12, 21, 40, 8, 120], [-34, 10, 74, 13, 130], [30, 12, 66, 9, 120], [-16, TOP + 5, 16, 8, 80], [18, TOP + 7, -6, 7, 80],
  ] : [
    [-18, TOP, 18, 7, 30], [5, TOP, 9, 8, 34], [20, TOP, -4, 6, 28], [-31, TOP, -12, 7, 30], [-40, 0, 62, 9, 36], [31, 0, 66, 8, 34],
  ]);
  world.add(shafts.mesh);
  if (await stop()) return null;

  // ---------------------------------------------------------------- people, festivals, weather
  const lifeCtx = { world, lowPower, top: TOP, wall: WALL, wallHeight: 5.5, houses: houseSpots };
  const villagers = buildVillagers(lifeCtx);
  if (await stop()) return null;
  const city = buildCityDetails(lifeCtx);
  for (const material of [M.garden, M.wood]) snowTops(material, air);
  city.group.traverse(object => {
    const material = (object as THREE.Mesh).material;
    if (material instanceof THREE.MeshStandardMaterial) snowTops(material, air);
  });
  if (await stop()) return null;
  const decor = own(buildFestivals(lifeCtx));
  let isStill = still;
  let rain: THREE.LineSegments | null = null;
  let snowfall: ReturnType<typeof buildSnowfall> | null = null;
  /** Pixels one metre covers a metre away: sizes the flakes and puffs. */
  let pixelsPerMetre = 1;
  const mobs = buildMobs(lifeCtx);
  if (await stop()) return null;

  // Surfaces that darken and shine when wet.
  const wettable = [M.paving, M.stone, M.stoneDark, M.trim, M.house, M.sand, M.ground, M.rock, M.dome].map(m => ({ m, rough: m.roughness, color: m.color.clone() }));

  const ramp = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const sunVec = new THREE.Vector3();
  const tintColor = new THREE.Color();

  let targetSky: SkyState = initialSky;
  const resolveSolarAngles = (state: SkyState) => {
    if (state.mode === 'day') return { elevation: DAY_SHOWCASE_EL, azimuth: DAY_SHOWCASE_AZ };
    if (state.mode === 'night') return { elevation: NIGHT_SHOWCASE_EL, azimuth: DAY_SHOWCASE_AZ };
    return { elevation: state.elevation, azimuth: state.azimuth };
  };
  let { elevation: renderedEl, azimuth: renderedAz } = resolveSolarAngles(initialSky);
  let renderedDay = daylightFor(renderedEl);
  let renderedLook = lookFor(initialSky.weather);
  let skyAnim: { fromEl: number; toEl: number; fromAz: number; toAz: number; fromLook: Look; toLook: Look; elapsed: number; duration: number } | null = null;

  /** Where the sun was when the shadows were last drawn. */
  let shadowEl = Infinity;
  let shadowAz = Infinity;

  /** wx is the weather to show, which may be part way between two; settled is false while it still changes. */
  function applySky(state: SkyState, elevation: number, azimuth: number, wx: Look, settled = true) {
    // The sun's direction in the scene: north is -z, east is +x.
    renderedEl = elevation;
    renderedAz = azimuth;
    renderedLook = wx;
    const el = THREE.MathUtils.degToRad(elevation);
    const az = THREE.MathUtils.degToRad(azimuth);
    sunVec.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    const day = daylightFor(elevation);
    renderedDay = day;
    // The town's clock: the real hour in India, or noon and near midnight when the sky is pinned.
    const hour = state.mode === 'day' ? 12 : state.mode === 'night' ? 23 : istHour();
    mobs.setDaylight(day);
    mobs.setHour(hour);
    villagers.setActivity(townActivity(hour));
    // Weather drifting in moves no shadow, and drawing them all again each frame is what a slow graphics chip feels most.
    if (settled || Math.abs(elevation - shadowEl) > 0.25 || Math.abs(azimuth - shadowAz) > 0.25) {
      shadowEl = elevation;
      shadowAz = azimuth;
      renderer.shadowMap.needsUpdate = true;
    }
    const { day: D, night: N } = LOOK;

    // Sky domes: the physical sky by day, the starry dome laid over it as it gets dark.
    (skyU.sunPosition.value as THREE.Vector3).copy(sunVec);
    skyU.cloudCoverage.value = wx.cover;
    skyU.cloudDensity.value = wx.density;
    // Dust and haze scatter more light (and redden the sun).
    skyU.mieCoefficient.value = 0.009 * wx.mie;
    sky.visible = day > 0.01;
    (nightSky.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 1 - day;
    (nightSky.material as THREE.ShaderMaterial).uniforms.uDusk.value = horizonGlow(elevation) * (1 - wx.veil);
    nightSky.visible = day < 0.99;
    const starMat = stars.material as THREE.PointsMaterial;
    starMat.opacity = 0.9 * (1 - day) ** 2 * wx.stars;
    stars.visible = starMat.opacity > 0.01;

    // Luminous 3D Sun disc and golden-hour corona above the fort sky.
    const sunOpacity = ramp(-2, 4, elevation) * Math.max(0.25, wx.sun) * (1 - wx.veil * 0.9);
    sunDisc.position.copy(sunVec).multiplyScalar(1470);
    sunDisc.lookAt(0, 0, 0);
    sunHalo.position.copy(sunVec).multiplyScalar(1485);
    sunHalo.lookAt(0, 0, 0);
    (sunDiscMat.uniforms.uColor.value as THREE.Color).set('#ff9648').lerp(new THREE.Color('#fff6d9'), ramp(0, 14, elevation));
    (sunHaloMat.uniforms.uColor.value as THREE.Color).set('#ff7a3c').lerp(new THREE.Color('#ffd98c'), ramp(0, 14, elevation));
    sunDiscMat.uniforms.uOpacity.value = sunOpacity;
    sunHaloMat.uniforms.uOpacity.value = 0.72 * sunOpacity;
    sunDisc.visible = sunOpacity > 0.01;
    sunHalo.visible = sunOpacity > 0.01;

    // The moon where it really is over JIIT now, in its real phase (or framed over the fort when pinned to night).
    const real = state.mode === 'live' ? state.moon : undefined;
    const realInFront = Boolean(real && real.elevation > 2 && Math.cos(THREE.MathUtils.degToRad(real.azimuth)) > 0.2);
    if (real && realInFront) {
      const mel = THREE.MathUtils.degToRad(real.elevation);
      const maz = THREE.MathUtils.degToRad(real.azimuth);
      moonVec.set(Math.sin(maz) * Math.cos(mel), Math.sin(mel), -Math.cos(maz) * Math.cos(mel)).normalize();
    } else moonVec.copy(MOON_DIR);
    moon.position.copy(moonVec).multiplyScalar(1480);
    moon.lookAt(0, 0, 0);
    moonHalo.position.copy(moonVec).multiplyScalar(1490);
    moonHalo.lookAt(0, 0, 0);
    const moonUp = !real || real.elevation > -1;
    const illumination = real ? Math.max(0.22, real.illumination) : 0.94;
    moonMat.uniforms.uLit.value = illumination;
    moonMat.uniforms.uWaxing.value = !real || real.waxing ? 1 : 0;
    const moonAlpha = moonUp ? (1 - ramp(0.05, 0.55, day)) * (1 - wx.veil) * Math.min(1, wx.stars * 4) : 0;
    moonMat.uniforms.uOpacity.value = moonAlpha;
    moonHaloMat.uniforms.uOpacity.value = 0.42 * moonAlpha;
    moon.visible = moonAlpha > 0.01;
    moonHalo.visible = moonAlpha > 0.01;
    moonHemi.intensity = (1 - day) * 0.62 * Math.max(0.4, wx.sun);

    // Sun by day (warmer near the horizon), moon by night.
    if (elevation >= -1) {
      sun.position.copy(sunVec).multiplyScalar(260).add(sun.target.position);
      sun.color.set('#ff9455').lerp(new THREE.Color(D.light), ramp(0, 25, elevation));
      sun.intensity = D.intensity * ramp(-1, 12, elevation) * wx.sun;
    } else {
      // Soft silver-blue moonlight illuminates the castle stonework without blowing out shadows.
      sun.position.copy(moonUp ? moonVec : MOON_DIR).multiplyScalar(260).add(sun.target.position);
      sun.color.set(N.light);
      const moonlight = moonUp ? 0.55 + 0.45 * illumination : 0.45;
      sun.intensity = N.intensity * ramp(-1, -8, elevation) * Math.max(0.35, wx.sun) * moonlight;
    }

    // Fog: night blue to day sand, warm at sunrise and sunset, grey in bad weather.
    fog.color.set(N.fog).lerp(new THREE.Color(D.fog), day);
    const glow = Math.max(0, 1 - Math.abs(elevation) / 9) * 0.4;
    // Dimmer as the light goes, or the hills would shine against a dark sky.
    if (glow > 0) fog.color.lerp(new THREE.Color('#e3a27a').multiplyScalar(THREE.MathUtils.lerp(0.12, 0.8, day * day)), glow * (1 - wx.tintAmt));
    // After dark haze and fog take on the night: kept dark so the hills sink into the sky instead of glowing pale.
    tintColor.setRGB(wx.tint[0], wx.tint[1], wx.tint[2], THREE.SRGBColorSpace).multiplyScalar(THREE.MathUtils.lerp(0.06, 1, day));
    fog.color.lerp(tintColor, wx.tintAmt);
    fog.density = THREE.MathUtils.lerp(N.fogDensity, D.fogDensity, day) * wx.fog;
    if (rich) {
      const { shadows, lights, vivid } = gradeFor(elevation, wx);
      grade.uGradeShadows.value.set(shadows[0], shadows[1], shadows[2], 0);
      grade.uGradeLights.value.set(lights[0], lights[1], lights[2], vivid);
    }
    renderer.toneMappingExposure = THREE.MathUtils.lerp(N.exposure, D.exposure, day) * wx.exposure;

    // After the fog, whose colour is the veil's.
    cast.uVeil.value = wx.veil;
    cast.uGlow.value = horizonGlow(elevation) * (1 - wx.veil * 0.75);
    if (day > 0.5 && (settled || !dayEnv)) bakeDayLight(elevation, azimuth, wx);
    scene.environment = day > 0.5 && dayEnv ? dayEnv.texture : nightEnv.texture;
    scene.environmentIntensity = THREE.MathUtils.lerp(N.env, D.env, day) * wx.light * (1 - 0.5 * ramp(12, 42, elevation));

    // Lamps come on as the light goes: fort windows, city windows, the watchtower brazier.
    const dusk = 1 - day;
    M.window.emissiveIntensity = N.windows * dusk;
    // Street lamps are lit from dusk to dawn.
    const lit = THREE.MathUtils.smoothstep(dusk, 0.35, 0.8);
    M.lamp.emissiveIntensity = 2.6 * lit;
    if (lampPool) lampPool.opacity = 0.55 * lit;
    if (lampHalo) lampHalo.opacity = 0.75 * lit;
    // People put their lamps out as they go to bed, house by house.
    city.setLamps(3.2 * dusk, lampShare(hour));
    for (const light of brazierLights) light.intensity = N.brazier * dusk;
    for (const ember of embers) ember.visible = day < 0.6;

    // Rain (allocated lazily on first rain), accumulated snow on roofs & castle, and wet stone.
    const festivalSnow = state.festival === 'snow' ? 0.96 : state.festival === 'newyear' ? 0.88 : 0;
    const snowAmount = Math.max(wx.snow, festivalSnow);
    air.uSnow.value = snowAmount;
    air.uWet.value = wx.wet;
    air.uGust.value = wx.wind;
    if (wx.rain && !rain) {
      rain = buildRain(lifeCtx);
      fallingRain(rain, air);
    }
    if (wx.snow && !snowfall) {
      snowfall = buildSnowfall(air, lowPower);
      snowfall.material.uniforms.uSize.value = pixelsPerMetre;
      world.add(snowfall);
    }
    if (snowfall) {
      snowfall.visible = wx.snow > 0.4 && !state.festival;
      snowfall.material.uniforms.uLight.value = 0.3 + 0.7 * day;
    }
    smoke.material.uniforms.uDay.value = day;
    const shining = shaftStrength(elevation) * wx.shafts;
    shafts.mesh.visible = shining > 0.01;
    shafts.material.uniforms.uStrength.value = (rich ? 0.3 : 0.2) * shining;
    shafts.material.uniforms.uSun.value.copy(sunVec);
    shafts.material.uniforms.uColor.value.copy(sunHaloMat.uniforms.uColor.value as THREE.Color);
    if (rain) {
      rain.visible = wx.rain > 0.02;
      (rain.material as THREE.LineBasicMaterial).opacity = THREE.MathUtils.lerp(0.16, 0.34, day) * wx.rain;
    }
    for (const { m, rough, color } of wettable) {
      m.roughness = rough * (1 - 0.35 * wx.wet);
      m.color.copy(color).multiplyScalar(1 - 0.26 * wx.wet);
    }

    decor.setFestival(state.festival, state.festival ? { build: buildFestivalScene, still: isStill } : undefined);
    decor.applyDaylight(day, dusk);
  }
  applySky(initialSky, renderedEl, renderedAz, renderedLook);

  // ---------------------------------------------------------------- camera
  const homePos = new THREE.CatmullRomCurve3(HOME_PATH.map(s => v3(s.pos)), false, 'centripetal');
  const homeLook = new THREE.CatmullRomCurve3(HOME_PATH.map(s => v3(s.look)), false, 'centripetal');

  let currentStation = station;
  let lifeOn = life;
  let lastFrame = -1;
  let lastGate = -1;
  // Every third frame of a 60 Hz screen: an even beat, and it leaves the graphics chip time for the page.
  const lifeFps = 22;
  const alive = () => lifeOn && !isStill;
  // A still fort is one picture per page: scrolling does not redraw it.
  let scroll = still ? 0 : initialScroll;
  let visible = initiallyVisible;
  let wantPtrX = 0;
  let wantPtrY = 0;
  let curPtrX = 0;
  let curPtrY = 0;
  const camRight = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  let flight: { from: THREE.Vector3; fromLook: THREE.Vector3; start: number; duration: number } | null = null;

  function applyPointerParallax(out: THREE.Vector3, outLook: THREE.Vector3) {
    if (isStill || (Math.abs(curPtrX) <= 0.0005 && Math.abs(curPtrY) <= 0.0005)) return;
    const dist = Math.max(24, Math.min(180, out.distanceTo(outLook)));
    camRight.subVectors(outLook, out).cross(camera.up).normalize();
    out.addScaledVector(camRight, curPtrX * dist * 0.135);
    out.y += -curPtrY * dist * 0.068;
    outLook.addScaledVector(camRight, curPtrX * dist * 0.02);
    outLook.y += -curPtrY * dist * 0.012;
  }

  function target(out: THREE.Vector3, outLook: THREE.Vector3) {
    if (currentStation === 'home') {
      homePos.getPoint(scroll, out);
      homeLook.getPoint(scroll, outLook);
      applyPointerParallax(out, outLook);
      return;
    }
    const s: Station = STATIONS[currentStation] ?? STATIONS.elsewhere;
    outLook.set(...s.look);
    // Stand back from the station so the whole building and some sky show, and aim
    // to the left of it so it sits to the right of the page title. Scrolling the
    // page walks the camera slowly around the building.
    const turn = isStill ? 0 : scroll * 0.7;
    const offset = v3(s.pos).sub(outLook).multiplyScalar(1.8);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
    out.copy(outLook).add(offset);
    out.y += 6 + (isStill ? 0 : scroll * 8);
    const side = new THREE.Vector3().subVectors(outLook, out).cross(camera.up).normalize();
    outLook.addScaledVector(side, -offset.length() * 0.28);
    outLook.y += 4;
    applyPointerParallax(out, outLook);
  }

  target(camPos, camLook);

  function resize({ width, height }: FortView) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 0.8 ? 58 : camera.aspect < 1.2 ? 48 : 38;
    camera.updateProjectionMatrix();
    pixelsPerMetre = (height * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    smoke.material.uniforms.uSize.value = pixelsPerMetre;
    if (snowfall) snowfall.material.uniforms.uSize.value = pixelsPerMetre;
  }
  resize(view);

  // ---------------------------------------------------------------- drawing on demand
  const clock = new THREE.Timer();
  let running = false;
  let compiled = false;
  // The first frame after load jumps straight to the right spot instead of flying there.
  let snap = true;

  /** 0 = gate shut, 1 = wide open. Only the landing page scroll closes it. */
  function gateOpen() {
    if (currentStation !== 'home') return 1;
    const t = Math.min(1, Math.max(0, (scroll - 0.05) / 0.16));
    return t * t * (3 - 2 * t);
  }

  const pace = createPace();

  function draw() {
    if (!compiled) return;
    const angle = gateOpen() * 1.55;
    if (angle !== lastGate) {
      lastGate = angle;
      renderer.shadowMap.needsUpdate = true;
    }
    for (const hinge of gateLeaves) hinge.rotation.y = hinge.userData.side * angle;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    const started = performance.now();
    renderer.render(scene, camera);
    pace.drew(performance.now() - started);
  }

  function tick() {
    if (!isStill && pace.tooSlow(performance.now())) {
      isStill = true;
      scroll = 0;
      onTooSlow();
    }
    clock.update();
    const dt = Math.min(clock.getDelta(), 0.1);
    if (alive()) air.uWind.value += dt * (0.6 + 0.4 * air.uGust.value);
    if (skyAnim) {
      skyAnim.elapsed = Math.min(skyAnim.duration, skyAnim.elapsed + dt);
      const t = skyAnim.duration > 0 ? skyAnim.elapsed / skyAnim.duration : 1;
      const e = t * t * (3 - 2 * t);
      const curEl = THREE.MathUtils.lerp(skyAnim.fromEl, skyAnim.toEl, e);
      let dAz = ((skyAnim.toAz - skyAnim.fromAz + 540) % 360) - 180;
      if (Math.abs(dAz) < 0.01) dAz = 0;
      const curAz = skyAnim.fromAz + dAz * e;
      if (t >= 1) {
        applySky(targetSky, skyAnim.toEl, skyAnim.toAz, skyAnim.toLook);
        skyAnim = null;
      } else applySky(targetSky, curEl, curAz, mixLooks(skyAnim.fromLook, skyAnim.toLook, e), false);
    }
    if (isStill) {
      curPtrX = 0;
      curPtrY = 0;
    } else {
      const pk = 1 - Math.exp(-dt * 15);
      curPtrX += (wantPtrX - curPtrX) * pk;
      curPtrY += (wantPtrY - curPtrY) * pk;
    }
    target(wantPos, wantLook);
    if (isStill || snap) {
      snap = false;
      camPos.copy(wantPos);
      camLook.copy(wantLook);
      flight = null;
    } else if (flight) {
      const k = Math.min(1, (clock.getElapsed() - flight.start) / flight.duration);
      const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      const mid = flight.from.clone().add(wantPos).multiplyScalar(0.5);
      mid.y += flight.from.distanceTo(wantPos) * 0.28;
      const a = flight.from.clone().lerp(mid, e);
      const b = mid.clone().lerp(wantPos, e);
      camPos.copy(a.lerp(b, e));
      camLook.copy(flight.fromLook).lerp(wantLook, e);
      if (k >= 1) flight = null;
    } else {
      const pointerMoving = !isStill && (Math.abs(wantPtrX - curPtrX) > 0.001 || Math.abs(wantPtrY - curPtrY) > 0.001);
      const k = 1 - Math.exp(-dt * (pointerMoving ? 10 : 6.5));
      camPos.lerp(wantPos, k);
      camLook.lerp(wantLook, k);
    }
    const festivalAnimated = Boolean(targetSky.festival) && !isStill;
    const pointerSettled = isStill || (Math.abs(curPtrX - wantPtrX) < 0.001 && Math.abs(curPtrY - wantPtrY) < 0.001);
    const cameraRests = !flight && pointerSettled && camPos.distanceToSquared(wantPos) < 1e-4 && camLook.distanceToSquared(wantLook) < 1e-4;
    const settled = cameraRests && !skyAnim;
    if (alive() || festivalAnimated) {
      // Gentle animation rate once the camera has settled.
      const now = clock.getElapsed();
      if (cameraRests && now - lastFrame < 1 / lifeFps) return;
      lastFrame = now;
      if (alive()) mobs.update(now);
      if (festivalAnimated) decor.update(now, renderedDay);
      draw();
      return;
    }
    // Only the sky is changing: it needs no more than the fort's usual rate.
    if (skyAnim && cameraRests && clock.getElapsed() - lastFrame < 1 / lifeFps) return;
    lastFrame = clock.getElapsed();
    draw();
    // Settled: stop drawing until something changes.
    if (settled) {
      renderer.setAnimationLoop(null);
      running = false;
    }
  }

  function wake() {
    if (running || released || !compiled || !visible) return;
    running = true;
    pace.rest();
    clock.reset();
    renderer.setAnimationLoop(tick);
  }

  // The rest of the build: shaders are prepared off this thread where the browser can.
  await Promise.all([renderer.compileAsync(scene, camera), painter.paint(sliceMs, pause, cancelled)]);
  if (await stop()) return null;
  compiled = true;
  draw();
  wake();
  onReady();

  return {
    setStation(key, at) {
      if (key === currentStation) return;
      currentStation = key;
      scroll = isStill ? 0 : at;
      if (!isStill) flight = { from: camPos.clone(), fromLook: camLook.clone(), start: clock.getElapsed(), duration: 1.8 };
      wake();
    },
    setScroll(at) {
      if (isStill || at === scroll) return;
      scroll = at;
      wake();
    },
    setPointer(x, y) {
      if (isStill) return;
      wantPtrX = Math.max(-1, Math.min(1, x));
      wantPtrY = Math.max(-1, Math.min(1, y));
      wake();
    },
    setView(next) {
      resize(next);
      draw();
      wake();
    },
    setVisible(value) {
      visible = value;
      if (visible) wake();
      else {
        renderer.setAnimationLoop(null);
        running = false;
      }
    },
    setSky(state) {
      const prevFestival = targetSky.festival;
      targetSky = state;
      const nextAngles = resolveSolarAngles(state);
      const nextLook = lookFor(state.weather);
      const festivalChanged = prevFestival !== state.festival;
      // Already on its way there: the minute's tick must not start the change again.
      if (!festivalChanged && skyAnim?.toLook === nextLook && Math.abs(nextAngles.elevation - skyAnim.toEl) < 0.5) return;
      const newWeather = nextLook !== renderedLook;
      if (isStill || (!newWeather && Math.abs(nextAngles.elevation - renderedEl) < 0.5)) {
        skyAnim = null;
        applySky(state, nextAngles.elevation, nextAngles.azimuth, nextLook);
        draw();
      } else {
        // The weather drifts in over a few seconds rather than at a stroke.
        skyAnim = { fromEl: renderedEl, toEl: nextAngles.elevation, fromAz: renderedAz, toAz: nextAngles.azimuth, fromLook: renderedLook, toLook: nextLook, elapsed: 0, duration: newWeather ? 3 : 0.95 };
        wake();
      }
    },
    setLife(on) {
      lifeOn = on;
      wake();
    },
    setStill(value, at) {
      isStill = value;
      scroll = value ? 0 : at;
      wake();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      clock.dispose();
      release();
    },
  };
}
