import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { HOME_PATH, STATIONS, TOP, type Station, type Vec3 } from '@/lib/world/stations';
import type { FestivalLook } from '@/lib/calendar/festivals.mjs';
import { daylightFor, type Weather } from '@/lib/world/sky.mjs';
import { buildCityDetails, buildFestivals, buildRain, buildVillagers, inHouse, type HouseSpot } from './life';
import { buildMobs } from './mobs';
import { buildDragon, DRAGON_EVENT } from './dragon';
import { facadeTexture, plasterTexture, prng, rockTexture, sandTexture, sandstoneTexture, triplanar } from './textures';

/**
 * The 3D fort behind every page: a sandstone hill fort on a rock plateau above
 * a blue-washed city, lit by a physically based sky. Everything is built in
 * code (no downloaded models or images).
 *
 * The sky follows the real sun over JIIT Noida (or a fixed day or night look),
 * the live weather on campus and the festival on the calendar. Rain, fog and
 * festival lights are part of the scene; none of it is animated.
 *
 * Nothing moves on its own. The camera walks a path on the landing page as you
 * scroll and flies to a part of the fort when you change page; frames are
 * drawn only while it is moving. Browser-only; load it lazily.
 */

export type SkyState = {
  /** live: use the real sun; day / night: a fixed look. */
  mode: 'live' | 'day' | 'night';
  /** Sun elevation and azimuth (degrees), used in live mode. */
  elevation: number;
  azimuth: number;
  weather: Weather;
  festival: FestivalLook | null;
};

export type FortWorld = {
  setStation: (key: string) => void;
  setSky: (sky: SkyState) => void;
  setStill: (still: boolean) => void;
  /** People and animals walking about (still if the device asks for reduced motion). */
  setLife: (on: boolean) => void;
  dispose: () => void;
};

type Options = { canvas: HTMLCanvasElement; sky: SkyState; still: boolean; station: string; lowPower: boolean; life?: boolean };

const v3 = (p: Vec3) => new THREE.Vector3(p[0], p[1], p[2]);

/** Wall outline seen from above (x, z). The gap between the last and first point is the main gate. */
const WALL: Array<[number, number]> = [
  [-8, 26], [-30, 20], [-42, 4], [-40, -20], [-26, -36], [0, -42], [24, -36], [40, -22], [44, 0], [34, 18], [8, 26],
];

/** Late-afternoon sun, low in the west behind the viewer's left shoulder. */
const SUN_DIR = new THREE.Vector3(-0.62, 0.42, 0.66).normalize();
const MOON_DIR = new THREE.Vector3(0.55, 0.62, -0.56).normalize();

const LOOK = {
  day: { fog: '#cdc8bd', fogDensity: 0.0019, exposure: 0.9, env: 0.45, light: '#ffdcae', intensity: 4.2, windows: 0, brazier: 0 },
  night: { fog: '#141f3b', fogDensity: 0.0024, exposure: 1.15, env: 0.8, light: '#b3c8f0', intensity: 1.2, windows: 3.4, brazier: 110 },
};

export function createFortWorld({ canvas, sky: initialSky, still, station, lowPower, life = true }: Options): FortWorld {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower && window.devicePixelRatio < 2, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !lowPower;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Shadows only change when the sun moves or the gate swings; walkers cast none.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const texSize = lowPower ? 256 : 512;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 3000);
  const fog = new THREE.FogExp2(LOOK.day.fog, LOOK.day.fogDensity);
  scene.fog = fog;

  // ---------------------------------------------------------------- textures and materials
  const T = {
    sandstone: sandstoneTexture(aniso, texSize),
    rock: rockTexture(aniso, texSize),
    sand: sandTexture(aniso, texSize),
    facade: facadeTexture(aniso, texSize),
    plaster: plasterTexture(aniso, Math.min(256, texSize)),
  };
  const stdMat = (params: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...params });
  const M = {
    sand: triplanar(stdMat({ map: T.sand, roughness: 1 }), 18),
    rock: triplanar(stdMat({ map: T.rock, roughness: 0.96 }), 14, T.sand),
    ground: triplanar(stdMat({ map: T.sand, roughness: 1, vertexColors: true }), 18),
    stone: triplanar(stdMat({ map: T.sandstone }), 4, undefined, TOP),
    // Curtain walls lean back into the sun, so they get a deeper ochre to stay sandstone rather than bleach.
    wallStone: triplanar(stdMat({ map: T.sandstone, color: '#c9c4ba' }), 4, undefined, TOP),
    stoneDark: triplanar(stdMat({ map: T.sandstone, color: '#a7a299' }), 4, undefined, TOP),
    trim: triplanar(stdMat({ map: T.sandstone, color: '#e9e4d8', roughness: 0.85 }), 2.2, undefined, TOP),
    paving: triplanar(stdMat({ map: T.sandstone, color: '#cfc9bc', roughness: 0.95 }), 3.2),
    dome: triplanar(stdMat({ map: T.plaster, color: '#5d6470', roughness: 0.7 }), 4),
    house: triplanar(stdMat({ map: T.facade, roughness: 0.9 }), 4, T.plaster, TOP),
    brass: stdMat({ color: '#c39132', roughness: 0.35, metalness: 0.85 }),
    wood: stdMat({ color: '#4b3220', roughness: 0.85 }),
    iron: stdMat({ color: '#2d2823', roughness: 0.55, metalness: 0.75 }),
    // Lamp-lit passage seen through the open gate.
    passage: stdMat({ color: '#21160c', roughness: 1, emissive: '#ffb866', emissiveIntensity: 0.85 }),
    window: stdMat({ color: '#17130f', roughness: 0.45, emissive: '#ffad4d', emissiveIntensity: 0 }),
    foliage: stdMat({ color: '#ffffff', roughness: 0.95 }),
    garden: stdMat({ color: '#55683a', roughness: 0.95 }),
    water: stdMat({ color: '#4d6b80', roughness: 0.12, metalness: 0.1 }),
    clothRed: stdMat({ color: '#7d1d2a', roughness: 0.9, side: THREE.DoubleSide }),
    clothSaffron: stdMat({ color: '#b88a22', roughness: 0.9, side: THREE.DoubleSide }),
    clothIndigo: stdMat({ color: '#23262e', roughness: 0.9, side: THREE.DoubleSide }),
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

  // A Rajput dome: a slight bulge above the drum, drawn in to a point.
  const domeProfile = [
    [0.0, 0], [1.0, 0], [1.08, 0.22], [1.06, 0.48], [0.92, 0.78], [0.68, 1.06], [0.4, 1.28], [0.16, 1.44], [0.05, 1.52], [0, 1.56],
  ].map(([x, y]) => new THREE.Vector2(x, y));

  const G = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 28),
    dome: new THREE.LatheGeometry(domeProfile, 28),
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
    cyl(M.brass, x, y + r * 1.5, z, 0.06 * r + 0.05, 0.5 * r + 0.3);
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

  /** A still flag: the cloth is curved as if caught in a light breeze. */
  const clothGeo = (() => {
    const g = new THREE.PlaneGeometry(2.6, 1.5, 12, 4);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const u = (pos.getX(i) + 1.3) / 2.6;
      pos.setZ(i, Math.sin(u * Math.PI * 1.6) * 0.28 * u);
      pos.setY(i, pos.getY(i) - u * u * 0.25);
    }
    g.translate(1.3, 0, 0);
    g.computeVertexNormals();
    return g;
  })();
  function flag(x: number, y: number, z: number, cloth: THREE.Material = M.clothSaffron) {
    cyl(M.wood, x, y, z, 0.09, 4.6);
    add(clothGeo, cloth, x, y + 3.8, z, 1, 1, 1);
  }

  function chhatri(x: number, y: number, z: number, s = 1) {
    const p = 1.1 * s;
    box(M.trim, x, y, z, 3.0 * s, 0.35 * s, 3.0 * s);
    for (const [dx, dz] of [[-p, -p], [p, -p], [-p, p], [p, p]]) cyl(M.trim, x + dx, y + 0.35 * s, z + dz, 0.16 * s, 1.9 * s);
    box(M.trim, x, y + 2.25 * s, z, 3.4 * s, 0.32 * s, 3.4 * s);
    dome(x, y + 2.57 * s, z, 1.35 * s);
  }

  // ---------------------------------------------------------------- sky and light
  const sky = new Sky();
  sky.scale.setScalar(2000);
  const skyU = sky.material.uniforms;
  skyU.rayleigh.value = 1.35;
  skyU.mieCoefficient.value = 0.009;
  skyU.mieDirectionalG.value = 0.86;
  (skyU.mieColor.value as THREE.Color).setRGB(0.95, 0.93, 0.88);
  skyU.cloudCoverage.value = 0.32;
  skyU.cloudDensity.value = 0.45;
  skyU.cloudSpeed.value = 0;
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
      uniforms: { uAlpha: { value: 1 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader:
        'uniform float uAlpha; varying vec3 vDir; void main(){ float h = vDir.y;' +
        ' vec3 top = vec3(0.012, 0.022, 0.06); vec3 hor = vec3(0.07, 0.11, 0.22); vec3 low = vec3(0.03, 0.045, 0.09);' +
        ' vec3 c = h > 0.0 ? mix(hor, top, pow(smoothstep(0.0, 0.7, h), 0.8)) : low; gl_FragColor = vec4(c, uAlpha); }',
    }),
  );
  nightSky.renderOrder = 1;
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
    return new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fff7e6', size: 1.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
  })();
  scene.add(stars);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(22, 48), new THREE.MeshBasicMaterial({ color: '#f4ecd8', fog: false, transparent: true }));
  moon.position.copy(MOON_DIR).multiplyScalar(1500);
  moon.lookAt(0, 0, 0);
  scene.add(moon);

  // Image-based light from each sky, so shaded sides pick up the sky's colour.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const dayEnvScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(50);
  for (const key of Object.keys(skyU)) {
    const value = skyU[key].value;
    if (value && typeof value === 'object' && 'clone' in value && key !== 'noiseMap') envSky.material.uniforms[key].value = (value as THREE.Vector3).clone();
    else if (key !== 'noiseMap') envSky.material.uniforms[key].value = value;
  }
  envSky.material.uniforms.showSunDisc.value = 0;
  dayEnvScene.add(envSky);
  const dayEnv = pmrem.fromScene(dayEnvScene, 0.04, 0.1, 200);
  const nightEnvScene = new THREE.Scene();
  const nightEnvMat = (nightSky.material as THREE.ShaderMaterial).clone();
  nightEnvMat.transparent = false;
  nightEnvScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 16, 8), nightEnvMat));
  const nightEnv = pmrem.fromScene(nightEnvScene, 0.04, 0.1, 200);

  const sun = new THREE.DirectionalLight(LOOK.day.light, LOOK.day.intensity);
  sun.castShadow = !lowPower;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 20, far: 600 });
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.35;
  sun.shadow.radius = 3;
  sun.target.position.set(0, 8, 10);
  scene.add(sun, sun.target);

  // ---------------------------------------------------------------- desert floor and the rock plateau
  {
    const ground = new THREE.PlaneGeometry(3400, 3400, 120, 120);
    ground.rotateX(-Math.PI / 2);
    const pos = ground.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const d = Math.hypot(x, z - 30);
      const ramp = Math.min(1, Math.max(0, (d - 200) / 220));
      const dune = (Math.sin(x * 0.011 + Math.cos(z * 0.004) * 2) * 0.6 + Math.cos(z * 0.015 + x * 0.003) * 0.4) * 14 + Math.sin(x * 0.05) * Math.cos(z * 0.045) * 2;
      // Rocky ridges of the Aravalli kind rising on the horizon, layer behind layer.
      const far = Math.min(1, Math.max(0, (d - 380) / 520));
      const ridge = (1 - Math.abs(Math.sin(x * 0.0042 + Math.sin(z * 0.0031) * 1.7))) ** 2 * 0.65 + (Math.sin(x * 0.0021 + z * 0.0017) * 0.5 + 0.5) * 0.35;
      const crag = Math.sin(x * 0.019 + z * 0.013) * Math.cos(z * 0.021 - x * 0.007);
      const hill = (ridge * 120 + crag * 14) * far * far;
      pos.setY(i, dune * ramp + hill);
      // Sand on the flats, brown rock up the slopes, patches of khejri scrub between.
      const rockiness = Math.min(1, hill / 70);
      const scrub = Math.max(0, Math.sin(x * 0.013) * Math.cos(z * 0.011) + Math.sin((x + z) * 0.004)) * 0.35 * (1 - rockiness) * Math.min(1, d / 260);
      colors.push(1 - rockiness * 0.36 - scrub * 0.3, 1 - rockiness * 0.42 - scrub * 0.12, 1 - rockiness * 0.5 - scrub * 0.42);
    }
    ground.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    ground.computeVertexNormals();
    const mesh = new THREE.Mesh(ground, M.ground);
    mesh.receiveShadow = true;
    world.add(mesh);

    // Plateau: the wall outline grown outwards, sampled finely so its cliffs can be broken up.
    const rand = prng(3);
    const raw = WALL.map(([x, z]) => [x * 1.24 + (rand() - 0.5) * 3, -8 + (z + 8) * 1.24 + (rand() - 0.5) * 3]);
    raw.unshift([0, -8 + 34 * 1.24]);
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < raw.length; i += 1) {
      const [ax, az] = raw[i];
      const [bx, bz] = raw[(i + 1) % raw.length];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2.2));
      for (let s = 0; s < steps; s += 1) {
        const t = s / steps;
        pts.push(new THREE.Vector2(ax + (bx - ax) * t, -(az + (bz - az) * t)));
      }
    }
    const rock = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
      depth: TOP - 3, steps: 6, bevelEnabled: true, bevelThickness: 3, bevelSize: 6, bevelSegments: 3, curveSegments: 1,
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
        Math.sin(y * 1.7) * 0.4;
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

  // ---------------------------------------------------------------- walls, bastions, battlements
  {
    const WALL_H = 5.5;
    const BASE_T = 2.7; // wall thickness at the foot
    const TOP_T = 2.0; // and at the walk: Rajput walls lean in (batter) as they rise
    // A box whose top face is narrower in depth than its base, so the wall slopes inward.
    const battered = (() => {
      const g = new THREE.BoxGeometry(1, 1, 1);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i += 1) if (pos.getY(i) > 0) pos.setZ(i, pos.getZ(i) * (TOP_T / BASE_T));
      g.computeVertexNormals();
      return g;
    })();
    // Kangura: the pointed, leaf-shaped merlon of Rajput forts.
    const kangura = (() => {
      const shape = new THREE.Shape();
      shape.moveTo(-0.5, 0);
      shape.lineTo(0.5, 0);
      shape.lineTo(0.5, 0.55);
      shape.quadraticCurveTo(0.5, 0.82, 0, 1);
      shape.quadraticCurveTo(-0.5, 0.82, -0.5, 0.55);
      shape.lineTo(-0.5, 0);
      const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 4 });
      g.translate(0, -0.5, -0.5);
      return g;
    })();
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
    instanced(kangura, M.wallStone, merlonSpots);
    instanced(G.box, M.wallStone, inner);
    instanced(G.box, M.trim, corbels);
    instanced(G.box, new THREE.MeshStandardMaterial({ color: '#1d150e', roughness: 1 }), slits, false);
  }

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
      chhatri(x, TOP + 13.5, z, 0.95);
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
    for (let i = 0; i < 3; i += 1) chhatri(-3 + i * 3, TOP + 11.6, z, 0.62);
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
    add(G.dome, M.brass, x + 7.5, TOP + 1.6, z + 5, 1.4, -1, 1.4);
  }

  // Records hall (Academics)
  {
    const x = -14;
    const z = -14;
    box(M.stone, x, TOP, z, 18, 7, 7);
    box(M.trim, x, TOP + 7, z, 19, 0.6, 8);
    openings(M.trim, x, TOP, z + 3.5, 5, 3.2, 2.2, 4.8);
    windows(x, TOP, z + 3.62, 5, 3.2, 1.6, 4.2);
    chhatri(x, TOP + 7.6, z, 1.2);
    chhatri(x - 7, TOP + 7.6, z, 0.85);
    chhatri(x + 7, TOP + 7.6, z, 0.85);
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
    chhatri(x, TOP + 18.6, z, 1.45);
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
    add(G.dome, M.brass, x, TOP + 23.7, z, 1.2, -0.7, 1.2);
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
    for (const dx of [-10, 10]) chhatri(x + dx, TOP + 10.7, z + 2, 1);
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

  // ---------------------------------------------------------------- the blue city
  const houseSpots: HouseSpot[] = [];
  {
    const rand = prng(11);
    // Lime-washed houses: most in the indigo blues of the old city, some left white or sand.
    const tints = ['#6a8cbd', '#7b98c4', '#8fa8cf', '#5e7cae', '#b4c3da', '#e4d9c6', '#d3c1a2', '#7290bf'];
    const spots: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
    const roofs: THREE.Matrix4[] = [];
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
      const tint = new THREE.Color(tints[Math.floor(rand() * tints.length)]);
      spots.push({ m: tmp.matrix.clone(), c: tint });
      houseSpots.push({ x, z, w, d, h, rot, tint });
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
        const c = new THREE.Color(tints[Math.floor(rand() * tints.length)]).offsetHSL(0, 0, 0.03);
        spots.push({ m: tmp.matrix.clone(), c });
        houseSpots[houseSpots.length - 1].upper = true;
        houseSpots.push({ x: ux, z: uz, w: uw, d: ud, h: h + uh, rot, base: h, tint: c });
      }
      if (rand() < 0.4) {
        // A stair hut or water tank on the roof.
        const s = 1.2 + rand() * 1.2;
        tmp.position.set(x + (rand() - 0.5) * (w - s), h + s * 0.45, z + (rand() - 0.5) * (d - s));
        tmp.scale.set(s, s * 0.9, s);
        tmp.updateMatrix();
        roofs.push(tmp.matrix.clone());
      }
    }
    const houses = new THREE.InstancedMesh(G.box, M.house, spots.length);
    spots.forEach(({ m, c }, i) => {
      houses.setMatrixAt(i, m);
      houses.setColorAt(i, c);
    });
    houses.instanceMatrix.needsUpdate = true;
    houses.castShadow = true;
    houses.receiveShadow = true;
    world.add(houses);
    const huts = new THREE.InstancedMesh(G.box, M.dome, roofs.length);
    roofs.forEach((m, i) => huts.setMatrixAt(i, m));
    huts.instanceMatrix.needsUpdate = true;
    huts.castShadow = true;
    huts.receiveShadow = true;
    world.add(huts);

    const greens = ['#5b6e3b', '#4f6234', '#6a7a42', '#46582f'];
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
      // A wide canopy of two or three clumps (neem and khejri spread out, not up).
      const clumps = 2 + Math.floor(rand() * 2);
      for (let k = 0; k < clumps; k += 1) {
        const a = rand() * Math.PI * 2;
        const off = k === 0 ? 0 : s * 0.55;
        const ks = k === 0 ? s : s * (0.6 + rand() * 0.25);
        tmp.position.set(x + Math.cos(a) * off, trunk + ks * 0.55 - (k === 0 ? 0 : 0.3), z + Math.sin(a) * off);
        tmp.rotation.set(rand(), rand() * Math.PI, rand());
        tmp.scale.set(ks, ks * 0.78, ks);
        tmp.updateMatrix();
        trees.push({ m: tmp.matrix.clone(), c: green.clone().offsetHSL(0, 0, (rand() - 0.5) * 0.05) });
      }
    }
    const trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 1, 1, 6), M.wood, trunks.length);
    trunks.forEach((m, i) => trunkMesh.setMatrixAt(i, m));
    trunkMesh.instanceMatrix.needsUpdate = true;
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    world.add(trunkMesh);
    const treeMesh = new THREE.InstancedMesh(G.leaf, M.foliage, trees.length);
    trees.forEach(({ m, c }, i) => {
      treeMesh.setMatrixAt(i, m);
      treeMesh.setColorAt(i, c);
    });
    treeMesh.instanceMatrix.needsUpdate = true;
    treeMesh.castShadow = true;
    treeMesh.receiveShadow = true;
    world.add(treeMesh);
  }

  // ---------------------------------------------------------------- people, festivals, weather
  const lifeCtx = { world, lowPower, top: TOP, wall: WALL, wallHeight: 5.5, houses: houseSpots };
  buildVillagers(lifeCtx);
  const city = buildCityDetails(lifeCtx);
  const decor = buildFestivals(lifeCtx);
  const rain = buildRain(lifeCtx);
  const mobs = buildMobs(lifeCtx);
  const dragon = buildDragon(lifeCtx);

  // Surfaces that darken and shine when wet.
  const wettable = [M.paving, M.stone, M.stoneDark, M.trim, M.house, M.sand, M.ground, M.rock, M.dome].map(m => ({ m, rough: m.roughness, color: m.color.clone() }));

  /** How each kind of weather changes the light. */
  const WEATHER: Record<Weather, { cover: number; density: number; sun: number; fog: number; tint: string; tintAmt: number; exposure: number; stars: number; rain: boolean; wet: boolean }> = {
    clear: { cover: 0.32, density: 0.45, sun: 1, fog: 1, tint: '#ffffff', tintAmt: 0, exposure: 1, stars: 1, rain: false, wet: false },
    clouds: { cover: 0.78, density: 0.72, sun: 0.5, fog: 1.4, tint: '#b8b3aa', tintAmt: 0.35, exposure: 0.95, stars: 0.3, rain: false, wet: false },
    haze: { cover: 0.4, density: 0.45, sun: 0.7, fog: 2.4, tint: '#cdb894', tintAmt: 0.5, exposure: 1, stars: 0.4, rain: false, wet: false },
    fog: { cover: 0.6, density: 0.6, sun: 0.32, fog: 5.5, tint: '#cbc8c1', tintAmt: 0.8, exposure: 0.95, stars: 0, rain: false, wet: false },
    rain: { cover: 0.96, density: 0.92, sun: 0.22, fog: 2.6, tint: '#7f8a96', tintAmt: 0.6, exposure: 0.82, stars: 0, rain: true, wet: true },
    storm: { cover: 1, density: 1, sun: 0.12, fog: 3.1, tint: '#4c5563', tintAmt: 0.72, exposure: 0.7, stars: 0, rain: true, wet: true },
  };

  const ramp = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const sunVec = new THREE.Vector3();
  const tintColor = new THREE.Color();

  function applySky(state: SkyState) {
    // The sun's direction in the scene: north is -z, east is +x.
    let elevation = state.elevation;
    let azimuth = state.azimuth;
    if (state.mode === 'day') {
      elevation = 25;
      azimuth = 232;
    } else if (state.mode === 'night') {
      elevation = -30;
      azimuth = 232;
    }
    const el = THREE.MathUtils.degToRad(elevation);
    const az = THREE.MathUtils.degToRad(azimuth);
    sunVec.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    const day = daylightFor(elevation);
    mobs.setDaylight(day);
    dragon.setDaylight(day);
    renderer.shadowMap.needsUpdate = true;
    const wx = WEATHER[state.weather] ?? WEATHER.clear;
    const { day: D, night: N } = LOOK;

    // Sky domes: the physical sky by day, the starry dome laid over it as it gets dark.
    (skyU.sunPosition.value as THREE.Vector3).copy(sunVec);
    skyU.cloudCoverage.value = wx.cover;
    skyU.cloudDensity.value = wx.density;
    // Dust and haze scatter more light (and redden the sun).
    skyU.mieCoefficient.value = 0.009 * (state.weather === 'haze' ? 3 : state.weather === 'clear' ? 1 : 1.8);
    sky.visible = day > 0.01;
    (nightSky.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 1 - day;
    nightSky.visible = day < 0.99;
    const starMat = stars.material as THREE.PointsMaterial;
    starMat.opacity = 0.85 * (1 - day) ** 2 * wx.stars;
    stars.visible = starMat.opacity > 0.01;
    const moonMat = moon.material as THREE.MeshBasicMaterial;
    moonMat.opacity = (1 - ramp(0.1, 0.5, day)) * (wx.stars > 0 ? 1 : 0.15);
    moon.visible = moonMat.opacity > 0.01;
    scene.environment = day > 0.5 ? dayEnv.texture : nightEnv.texture;
    scene.environmentIntensity = THREE.MathUtils.lerp(N.env, D.env, day) * (0.7 + 0.3 * wx.sun);

    // Sun by day (warmer near the horizon), moon by night.
    if (elevation >= -1) {
      sun.position.copy(sunVec).multiplyScalar(260).add(sun.target.position);
      sun.color.set('#ff9455').lerp(new THREE.Color(D.light), ramp(0, 25, elevation));
      sun.intensity = D.intensity * ramp(-1, 12, elevation) * wx.sun;
    } else {
      sun.position.copy(MOON_DIR).multiplyScalar(260).add(sun.target.position);
      sun.color.set(N.light);
      sun.intensity = N.intensity * ramp(-1, -8, elevation) * Math.max(0.25, wx.sun);
    }

    // Fog: night blue to day sand, warm at sunrise and sunset, grey in bad weather.
    fog.color.set(N.fog).lerp(new THREE.Color(D.fog), day);
    const glow = Math.max(0, 1 - Math.abs(elevation) / 9) * 0.4;
    if (glow > 0) fog.color.lerp(new THREE.Color('#e3a27a'), glow * (1 - wx.tintAmt));
    // After dark haze and fog take on the night: kept dark so the hills sink into the sky instead of glowing pale.
    tintColor.set(wx.tint).multiplyScalar(THREE.MathUtils.lerp(0.06, 1, day));
    fog.color.lerp(tintColor, wx.tintAmt);
    fog.density = THREE.MathUtils.lerp(N.fogDensity, D.fogDensity, day) * wx.fog;
    renderer.toneMappingExposure = THREE.MathUtils.lerp(N.exposure, D.exposure, day) * wx.exposure;

    // Lamps come on as the light goes: fort windows, city windows, the watchtower brazier.
    const dusk = 1 - day;
    M.window.emissiveIntensity = N.windows * dusk;
    city.litMaterial.emissiveIntensity = 3.2 * dusk;
    for (const light of brazierLights) light.intensity = N.brazier * dusk;
    for (const ember of embers) ember.visible = day < 0.6;

    // Rain and wet stone.
    rain.visible = wx.rain;
    (rain.material as THREE.LineBasicMaterial).opacity = THREE.MathUtils.lerp(0.16, 0.34, day);
    for (const { m, rough, color } of wettable) {
      m.roughness = wx.wet ? rough * 0.5 : rough;
      m.color.copy(color);
      if (wx.wet) m.color.multiplyScalar(0.74);
    }

    // Festival decorations; fireworks only after dark, lamps dimmer by day.
    for (const [look, group] of Object.entries(decor.groups)) group.visible = look === state.festival;
    for (const group of decor.night) group.visible = day < 0.35;
    for (const light of decor.lights) light.intensity = 55 * dusk;
    for (const m of decor.glows) m.color.copy(m.userData.base as THREE.Color).multiplyScalar(THREE.MathUtils.lerp(1, 0.55, day));
  }
  applySky(initialSky);

  // ---------------------------------------------------------------- camera
  const homePos = new THREE.CatmullRomCurve3(HOME_PATH.map(s => v3(s.pos)), false, 'centripetal');
  const homeLook = new THREE.CatmullRomCurve3(HOME_PATH.map(s => v3(s.look)), false, 'centripetal');

  let currentStation = station;
  let isStill = still;
  let lifeOn = life;
  let lastFrame = -1;
  let lastGate = -1;
  const lifeFps = lowPower ? 20 : 30;
  const alive = () => lifeOn && !isStill;
  let scroll = 0;
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  let flight: { from: THREE.Vector3; fromLook: THREE.Vector3; start: number; duration: number } | null = null;

  function readScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    scroll = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    if (currentStation !== 'home') return;
    // On the landing page each chapter lines up with one stop on the camera path.
    const chapters = Array.from(document.querySelectorAll<HTMLElement>('[data-fort-stop]'));
    if (chapters.length < 2) return;
    const y = window.scrollY + window.innerHeight * 0.25;
    const tops = chapters.map(el => el.getBoundingClientRect().top + window.scrollY);
    let index = 0;
    while (index < tops.length - 2 && y >= tops[index + 1]) index += 1;
    const frac = Math.min(1, Math.max(0, (y - tops[index]) / Math.max(1, tops[index + 1] - tops[index])));
    scroll = Math.min(1, (index + frac) / (chapters.length - 1));
  }

  function target(out: THREE.Vector3, outLook: THREE.Vector3) {
    if (currentStation === 'home') {
      homePos.getPoint(scroll, out);
      homeLook.getPoint(scroll, outLook);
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
  }

  target(camPos, camLook);

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 58 : camera.aspect < 1.2 ? 48 : 38;
    camera.updateProjectionMatrix();
  }
  resize();

  // ---------------------------------------------------------------- drawing on demand
  const clock = new THREE.Clock();
  let running = false;
  // The first frame after load jumps straight to the right spot instead of flying there.
  let snap = true;

  /** 0 = gate shut, 1 = wide open. Only the landing page scroll closes it. */
  function gateOpen() {
    if (currentStation !== 'home') return 1;
    const t = Math.min(1, Math.max(0, (scroll - 0.05) / 0.16));
    return t * t * (3 - 2 * t);
  }

  function draw() {
    const angle = gateOpen() * 1.55;
    if (angle !== lastGate) {
      lastGate = angle;
      renderer.shadowMap.needsUpdate = true;
    }
    for (const hinge of gateLeaves) hinge.rotation.y = hinge.userData.side * angle;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    renderer.render(scene, camera);
  }

  function tick() {
    const dt = Math.min(clock.getDelta(), 0.1);
    readScroll();
    target(wantPos, wantLook);
    if (isStill || snap) {
      snap = false;
      camPos.copy(wantPos);
      camLook.copy(wantLook);
      flight = null;
    } else if (flight) {
      const k = Math.min(1, (clock.elapsedTime - flight.start) / flight.duration);
      const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      const mid = flight.from.clone().add(wantPos).multiplyScalar(0.5);
      mid.y += flight.from.distanceTo(wantPos) * 0.28;
      const a = flight.from.clone().lerp(mid, e);
      const b = mid.clone().lerp(wantPos, e);
      camPos.copy(a.lerp(b, e));
      camLook.copy(flight.fromLook).lerp(wantLook, e);
      if (k >= 1) flight = null;
    } else {
      const k = 1 - Math.exp(-dt * 3.2);
      camPos.lerp(wantPos, k);
      camLook.lerp(wantLook, k);
    }
    const settled = !flight && camPos.distanceToSquared(wantPos) < 1e-4 && camLook.distanceToSquared(wantLook) < 1e-4;
    if (alive()) {
      // Townsfolk keep walking: a gentle frame rate once the camera has settled.
      const now = clock.elapsedTime;
      if (settled && now - lastFrame < 1 / lifeFps) return;
      lastFrame = now;
      mobs.update(now);
      dragon.update(now);
      draw();
      return;
    }
    dragon.group.visible = false;
    draw();
    // Settled: stop drawing until something changes.
    if (settled) {
      renderer.setAnimationLoop(null);
      running = false;
    }
  }

  function wake() {
    if (running || document.hidden) return;
    running = true;
    clock.getDelta();
    renderer.setAnimationLoop(tick);
  }

  // ---------------------------------------------------------------- events
  const onScroll = () => { readScroll(); wake(); };
  // The command palette can call the dragon in (only while the world is moving).
  const onDragon = () => {
    if (!alive()) return;
    dragon.summon(clock.elapsedTime);
    wake();
  };
  const onVisibility = () => {
    if (document.hidden) {
      renderer.setAnimationLoop(null);
      running = false;
    } else wake();
  };
  const observer = new ResizeObserver(() => { resize(); draw(); wake(); });
  observer.observe(canvas);
  // Page content can change height after load (lazy sections, data arriving).
  const layoutObserver = new ResizeObserver(() => { readScroll(); wake(); });
  layoutObserver.observe(document.body);
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener(DRAGON_EVENT, onDragon);

  readScroll();
  target(camPos, camLook);
  draw();
  wake();

  return {
    setStation(key) {
      if (key === currentStation) return;
      currentStation = key;
      readScroll();
      if (!isStill) flight = { from: camPos.clone(), fromLook: camLook.clone(), start: clock.elapsedTime, duration: 1.8 };
      wake();
    },
    setSky(state) {
      applySky(state);
      draw();
    },
    setLife(on) {
      lifeOn = on;
      wake();
    },
    setStill(value) {
      isStill = value;
      wake();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      layoutObserver.disconnect();
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener(DRAGON_EVENT, onDragon);
      for (const root of [scene, dayEnvScene, nightEnvScene]) {
        root.traverse(object => {
          const mesh = object as THREE.Mesh;
          mesh.geometry?.dispose();
          const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(material)) material.forEach(m => m.dispose());
          else material?.dispose();
        });
      }
      sky.dispose();
      envSky.dispose();
      Object.values(T).forEach(t => t.dispose());
      dayEnv.dispose();
      nightEnv.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
