import * as THREE from 'three';
import type { FestivalLook } from '@/lib/calendar/festivals.mjs';
import { prng } from './textures';

/**
 * People, lit windows, festival decorations and rain for the fort world.
 * Everything here is still (no animation): a moment frozen in time. Each part
 * is built once and switched on or off by the sky state.
 */

/** A house block. base: an upper storey standing on another house's roof. upper: has one. roofed: a pitched roof (no terrace). */
export type HouseSpot = { x: number; z: number; w: number; d: number; h: number; rot: number; base?: number; upper?: boolean; tint?: THREE.Color; roofed?: boolean };

export type Ctx = {
  world: THREE.Group;
  lowPower: boolean;
  top: number;
  wall: Array<[number, number]>;
  wallHeight: number;
  houses: HouseSpot[];
};

// Homespun wool and linen: undyed, earth-dyed and a few richer colours.
const CLOTHES = ['#5b4a3a', '#6e5a43', '#4a5560', '#7a2a2a', '#3f4a36', '#8a7a5a', '#594e6b', '#a39b86', '#2f3640', '#734c2f', '#5c3a2e'];
const SKIN = ['#e0b896', '#c99a74', '#b07d58', '#8d5a3b', '#d6a985', '#a06a45'];
// Hoods and hair.
const TURBAN = ['#3b2a1f', '#2a221c', '#5a4632', '#6d665c', '#1d1a17', '#4a3b2c'];

function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, items: Array<{ m: THREE.Matrix4; c?: THREE.Color }>, shadow = true) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
  items.forEach(({ m, c }, i) => {
    mesh.setMatrixAt(i, m);
    if (c) mesh.setColorAt(i, c);
  });
  mesh.count = items.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  return mesh;
}

/** Is (x, z) inside or right next to a house? */
export function inHouse(houses: HouseSpot[], x: number, z: number, pad = 0.8) {
  for (const h of houses) {
    const dx = x - h.x;
    const dz = z - h.z;
    if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
    const c = Math.cos(-h.rot);
    const s = Math.sin(-h.rot);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) < h.w / 2 + pad && Math.abs(lz) < h.d / 2 + pad) return true;
  }
  return false;
}

/** Points along the fort wall tops, spaced `step` metres apart. */
export function wallTopPoints(ctx: Ctx, step: number, y: number) {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < ctx.wall.length - 1; i += 1) {
    const [x1, z1] = ctx.wall[i];
    const [x2, z2] = ctx.wall[i + 1];
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(1, Math.floor(len / step));
    for (let k = 0; k < n; k += 1) {
      const t = (k + 0.5) / n;
      out.push(new THREE.Vector3(x1 + (x2 - x1) * t, y, z1 + (z2 - z1) * t));
    }
  }
  return out;
}

// ------------------------------------------------------------------ villagers
export function buildVillagers(ctx: Ctx) {
  const group = new THREE.Group();
  const rand = prng(41);
  const tmp = new THREE.Object3D();
  // Townsfolk stand in bands that go home one after another as the night
  // draws on (see setHour); the watch (band 0) stays at its post all night.
  const BANDS = 6;
  type Tinted = Array<{ m: THREE.Matrix4; c: THREE.Color }>;
  const lists = Array.from({ length: BANDS + 1 }, () => ({ bodies: [] as Tinted, heads: [] as Tinted, turbans: [] as Tinted }));
  const spears: Array<{ m: THREE.Matrix4 }> = [];

  const person = (x: number, y: number, z: number, opts: { guard?: boolean; scale?: number } = {}) => {
    const { bodies, heads, turbans } = lists[opts.guard ? 0 : 1 + Math.floor(rand() * BANDS)];
    const s = (opts.scale ?? 1) * (0.9 + rand() * 0.2);
    const cloth = opts.guard ? '#4a4d52' : CLOTHES[Math.floor(rand() * CLOTHES.length)];
    tmp.position.set(x, y + 0.62 * s, z);
    tmp.rotation.set(0, rand() * Math.PI * 2, 0);
    tmp.scale.set(s, s, s);
    tmp.updateMatrix();
    bodies.push({ m: tmp.matrix.clone(), c: new THREE.Color(cloth) });
    tmp.position.set(x, y + 1.38 * s, z);
    tmp.updateMatrix();
    heads.push({ m: tmp.matrix.clone(), c: new THREE.Color(SKIN[Math.floor(rand() * SKIN.length)]) });
    if (opts.guard || rand() < 0.45) {
      tmp.position.set(x, y + 1.5 * s, z);
      tmp.scale.set(s * 1.15, s * 0.7, s * 1.15);
      tmp.updateMatrix();
      turbans.push({ m: tmp.matrix.clone(), c: new THREE.Color(opts.guard ? '#8d949c' : TURBAN[Math.floor(rand() * TURBAN.length)]) });
    }
    if (opts.guard) {
      tmp.position.set(x + 0.35, y + 1.2 * s, z);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.set(1, s, 1);
      tmp.updateMatrix();
      spears.push({ m: tmp.matrix.clone() });
    }
  };

  const crowd = (cx: number, cz: number, r: number, n: number, y = 0, avoidHouses = false) => {
    let placed = 0;
    let tries = 0;
    while (placed < n && tries < n * 20) {
      tries += 1;
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * r;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      if (avoidHouses && inHouse(ctx.houses, x, z)) continue;
      person(x, y, z);
      placed += 1;
    }
  };

  const T = ctx.top;
  const dense = ctx.lowPower ? 0.45 : 1;

  // The road and ramp up to the gate.
  for (let i = 0; i < 46 * dense; i += 1) {
    const t = rand();
    if (t < 0.55) {
      // Ramp from (6, 0, 82) up to (0, TOP, 30)
      const k = rand();
      person(6 - 6 * k + (rand() - 0.5) * 3.4, T * k + 0.4, 82 - 52 * k);
    } else person(6 + (rand() - 0.5) * 4.6, 0.2, 84 + rand() * 90);
  }
  // Bazaar crowd and the hackathon arena.
  crowd(-34, 52, 10, Math.round(55 * dense), 0.25);
  crowd(36, 54, 8.5, Math.round(32 * dense), 0.1);
  for (let i = 0; i < 26 * dense; i += 1) {
    const a = rand() * Math.PI * 2;
    person(36 + Math.cos(a) * 12.3, 0.6, 54 + Math.sin(a) * 12.3);
  }
  // Inside the fort: around the courtyards, clear of the buildings.
  for (const [x, z, n] of [[-6, 18, 6], [2, 16, 5], [0, 8, 5], [-8, 2, 4], [12, -4, 4], [6, -16, 5], [20, -4, 3], [-30, -14, 3]] as const) {
    crowd(x, z, 3.2, Math.round(n * (ctx.lowPower ? 0.6 : 1)), T + 0.05);
  }
  // Gate guards and sentries on the walls.
  for (const x of [-3.6, 3.6, -9.8, 9.8]) person(x, T, 30.5, { guard: true });
  for (const p of wallTopPoints(ctx, 26, T + ctx.wallHeight + 0.35)) person(p.x, p.y, p.z, { guard: true });
  // City streets and rooftop terraces.
  let street = 0;
  let guard = 0;
  while (street < 170 * dense && guard < 6000) {
    guard += 1;
    const x = (rand() - 0.5) * 300;
    const z = -40 + rand() * 230;
    if ((x / 64) ** 2 + ((z + 8) / 54) ** 2 < 1.15 || Math.hypot(x, z - 40) > 170) continue;
    if (inHouse(ctx.houses, x, z)) continue;
    person(x, 0.05, z);
    street += 1;
  }
  const roofPeople = ctx.houses.filter(h => !h.upper && !h.roofed && rand() < (ctx.lowPower ? 0.05 : 0.1));
  for (const h of roofPeople) person(h.x + (rand() - 0.5) * (h.w - 1.2), h.h, h.z + (rand() - 0.5) * (h.d - 1.2));

  const skinMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75 });
  const clothMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
  const bodyGeo = new THREE.CylinderGeometry(0.2, 0.34, 1.24, 8);
  const headGeo = new THREE.SphereGeometry(0.17, 10, 8);
  const hoodGeo = new THREE.SphereGeometry(0.19, 10, 6);
  const bands = lists.map(({ bodies, heads, turbans }) => {
    const band = new THREE.Group();
    if (bodies.length) band.add(instanced(bodyGeo, clothMat, bodies));
    if (heads.length) band.add(instanced(headGeo, skinMat, heads));
    if (turbans.length) band.add(instanced(hoodGeo, clothMat, turbans));
    group.add(band);
    return band;
  });
  group.add(instanced(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5), new THREE.MeshStandardMaterial({ color: '#4b3220', roughness: 0.8 }), spears));

  // A few cows on the road and camels by the bazaar.
  const hide = new THREE.MeshStandardMaterial({ color: '#e9e1d2', roughness: 0.95 });
  const camelHide = new THREE.MeshStandardMaterial({ color: '#b98b55', roughness: 0.95 });
  const box = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, rot: number, parent: THREE.Object3D) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rot;
    mesh.castShadow = true;
    parent.add(mesh);
  };
  const animal = (x: number, z: number, rot: number, camel: boolean) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    const m = camel ? camelHide : hide;
    const legH = camel ? 1.5 : 0.8;
    for (const [lx, lz] of [[-0.5, -0.25], [-0.5, 0.25], [0.5, -0.25], [0.5, 0.25]]) box(m, lx, legH / 2, lz, 0.14, legH, 0.14, 0, g);
    box(m, 0, legH + 0.32, 0, 1.6, 0.65, 0.62, 0, g);
    if (camel) {
      box(m, 0, legH + 0.82, 0, 0.6, 0.45, 0.5, 0, g);
      box(m, 0.95, legH + 0.9, 0, 0.22, 1.1, 0.22, 0, g);
      box(m, 1.15, legH + 1.45, 0, 0.5, 0.26, 0.26, 0, g);
    } else {
      box(m, 0.95, legH + 0.45, 0, 0.45, 0.4, 0.36, 0, g);
      box(new THREE.MeshStandardMaterial({ color: '#3b2a1c' }), 1.0, legH + 0.75, 0, 0.06, 0.25, 0.5, 0, g);
    }
    group.add(g);
  };
  animal(8.5, 120, 0.4, false);
  animal(3.5, 150, -2.2, false);
  animal(9, 96, 1.4, false);
  animal(-46, 58, 0.8, true);
  animal(-44, 44, -0.6, true);

  ctx.world.add(group);
  return {
    group,
    /** Share of townsfolk (0 to 1) out of doors: the rest have gone home to sleep. */
    setActivity(share: number) {
      bands.forEach((band, k) => { band.visible = k === 0 || (k - 0.5) / BANDS < share; });
    },
  };
}

// ------------------------------------------------------------------ city windows and house details
/**
 * Window panes, doors, parapets, sunshades and washing lines on the city
 * houses. Some panes are lamp-lit after sunset (their glow is set by the sky).
 */
export function buildCityDetails(ctx: Ctx) {
  const rand = prng(57);
  const tmp = new THREE.Object3D();
  const lit: THREE.Matrix4[] = [];
  const dark: THREE.Matrix4[] = [];
  const doors: THREE.Matrix4[] = [];
  const ledges: THREE.Matrix4[] = [];
  const parapetsTinted: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
  const maxPanes = ctx.lowPower ? 1800 : 4200;
  const up = new THREE.Vector3(0, 1, 0);
  const place = (h: HouseSpot, face: number, u: number, y: number, out: number, sx: number, sy: number, sz: number, list: THREE.Matrix4[]) => {
    const depth = face % 2 === 0 ? h.d : h.w;
    const local = new THREE.Vector3(u, y, depth / 2 + out).applyAxisAngle(up, (face * Math.PI) / 2 + h.rot);
    tmp.position.set(h.x + local.x, local.y, h.z + local.z);
    tmp.rotation.set(0, (face * Math.PI) / 2 + h.rot, 0);
    tmp.scale.set(sx, sy, sz);
    tmp.updateMatrix();
    list.push(tmp.matrix.clone());
  };
  const frames: THREE.Matrix4[] = [];
  const hoods: THREE.Matrix4[] = [];
  const plinths: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
  const bands: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
  // Weathered stone dressings round doors, windows and eaves.
  const white = new THREE.Color('#a7a196');
  const ring = (h: HouseSpot, y: number, grow: number, height: number, c: THREE.Color, list: Array<{ m: THREE.Matrix4; c: THREE.Color }>) => {
    tmp.position.set(h.x, y, h.z);
    tmp.rotation.set(0, h.rot, 0);
    tmp.scale.set(h.w + grow, height, h.d + grow);
    tmp.updateMatrix();
    list.push({ m: tmp.matrix.clone(), c });
  };
  for (const h of ctx.houses) {
    const base = h.base ?? 0;
    // Lime-wash weathers paler at the top edges, where the sun and rain hit hardest.
    const lime = (h.tint ?? white).clone().lerp(white, 0.35);
    // Parapet: four thin walls round a flat roof, so the roof reads as a terrace, not a slab.
    for (const face of h.roofed ? [] : [0, 1, 2, 3]) {
      const along = face % 2 === 0 ? h.w : h.d;
      const m = [] as THREE.Matrix4[];
      place(h, face, 0, h.h + 0.32, -0.1, along + (face % 2 === 0 ? 0.04 : -0.36), 0.64, 0.2, m);
      parapetsTinted.push({ m: m[0], c: lime });
    }
    // A moulded cornice under the parapet and a ledge at every floor.
    ring(h, h.h - 0.08, 0.3, 0.18, lime, bands);
    for (let y = base + 4; y < h.h - 1; y += 4) ring(h, y, 0.22, 0.14, lime, bands);
    // A stone plinth where the house meets the street.
    if (!base) ring(h, 0.3, 0.26, 0.6, new THREE.Color('#b29270').offsetHSL(0, 0, (rand() - 0.5) * 0.06), plinths);
    // A door with a stone sunshade (chhajja) above it on one face.
    const doorFace = Math.floor(rand() * 4);
    const doorAlong = doorFace % 2 === 0 ? h.w : h.d;
    const du = (rand() - 0.5) * Math.max(0, doorAlong - 2);
    if (!base) {
      place(h, doorFace, du, 1.15, 0.05, 1.45, 2.5, 0.1, frames);
      place(h, doorFace, du, 1.05, 0.1, 1.1, 2.1, 0.08, doors);
      place(h, doorFace, du, 2.5, 0.28, 1.8, 0.14, 0.6, ledges);
    }
    if (lit.length + dark.length >= maxPanes) continue;
    const floors = Math.max(1, Math.round((h.h - base) / 4));
    for (const face of [0, 1, 2, 3]) {
      if (rand() < 0.3) continue;
      const along = face % 2 === 0 ? h.w : h.d;
      const per = Math.max(1, Math.floor(along / 2.2));
      const hooded = !ctx.lowPower && rand() < 0.55;
      for (let f = 0; f < floors; f += 1) {
        for (let k = 0; k < per; k += 1) {
          if (rand() < 0.3) continue;
          const u = (k - (per - 1) / 2) * 2.0;
          const y = base ? base + 1.6 + f * 4 : 1.7 + f * 4 + (f === 0 ? 0.6 : 0);
          if (y > h.h - 0.8) continue;
          if (!base && f === 0 && face === doorFace && Math.abs(u - du) < 1.4) continue;
          // A lime frame round each window, the glass set in front of it.
          place(h, face, u, y - 0.04, 0.04, 1.0, 1.45, 0.08, frames);
          if (hooded) place(h, face, u, y + 0.82, 0.2, 1.15, 0.08, 0.4, hoods);
          // Not every room has its lamp on.
          place(h, face, u, y, 0.085, 0.75, 1.15, 1, rand() < 0.6 ? lit : dark);
        }
      }
    }
  }
  const pane = new THREE.PlaneGeometry(1, 1);
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1b1814', roughness: 0.35, metalness: 0.1 });
  const group = new THREE.Group();
  // Lit rooms in bands: as the night goes on, band after band puts its lamp out.
  const BANDS = 6;
  const lampMats = Array.from({ length: BANDS }, () => new THREE.MeshStandardMaterial({ color: '#1c1712', roughness: 0.5, emissive: '#ffbf66', emissiveIntensity: 0 }));
  const banded: THREE.Matrix4[][] = lampMats.map(() => []);
  for (const m of lit) banded[Math.floor(rand() * BANDS)].push(m);
  banded.forEach((list, k) => { if (list.length) group.add(instanced(pane, lampMats[k], list.map(m => ({ m })), false)); });
  group.add(instanced(pane, darkMat, dark.map(m => ({ m })), false));
  const box = new THREE.BoxGeometry(1, 1, 1);
  // Not pure white: old lime and dressed stone are a little grey and warm, which keeps the terraces from glaring.
  const lime = new THREE.MeshStandardMaterial({ color: '#d6cfc2', roughness: 0.94 });
  group.add(instanced(box, new THREE.MeshStandardMaterial({ color: '#5a3b24', roughness: 0.8 }), doors.map(m => ({ m })), false));
  group.add(instanced(box, new THREE.MeshStandardMaterial({ color: '#8c877e', roughness: 0.9 }), [...ledges, ...hoods, ...frames].map(m => ({ m }))));
  group.add(instanced(box, lime, [...parapetsTinted, ...bands, ...plinths]));

  // Washing lines on some roofs: saris and shirts drying in the sun.
  const lineCloths = ['#d6577e', '#e8a31d', '#33437a', '#efe9dd', '#3f7a4a', '#b8322a', '#2f8c8a'];
  const lines = ctx.houses.filter(h => !h.roofed && !h.upper && rand() < (ctx.lowPower ? 0.15 : 0.3));
  for (const h of lines) {
    const half = Math.min(h.w, h.d) / 2 - 0.4;
    const a = new THREE.Vector3(-half, h.h + 1.5, -half * 0.6).applyAxisAngle(up, h.rot).add(new THREE.Vector3(h.x, 0, h.z));
    const b = new THREE.Vector3(half, h.h + 1.5, half * 0.6).applyAxisAngle(up, h.rot).add(new THREE.Vector3(h.x, 0, h.z));
    laundry(group, a, b, lineCloths, rand);
  }
  ctx.world.add(group);
  return {
    group,
    /** Lamp brightness after dark, and the share of rooms (0 to 1) still awake. */
    setLamps(intensity: number, share: number) {
      lampMats.forEach((mat, k) => { mat.emissiveIntensity = (k + 0.5) / BANDS < share ? intensity : 0; });
    },
  };
}

/** Rectangles of cloth hung on a sagging line. */
function laundry(group: THREE.Group, a: THREE.Vector3, b: THREE.Vector3, colors: string[], rand: () => number) {
  const points = sag(a, b, 0.75, 0.25);
  const tmp = new THREE.Object3D();
  const dir = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
  const items = points.slice(1, -1).filter(() => rand() < 0.75).map(p => {
    const len = 0.6 + rand() * 0.9;
    tmp.position.set(p.x, p.y - len / 2, p.z);
    tmp.rotation.set(0, dir, 0);
    tmp.scale.set(0.55, len, 1);
    tmp.updateMatrix();
    return { m: tmp.matrix.clone(), c: new THREE.Color(colors[Math.floor(rand() * colors.length)]) };
  });
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, side: THREE.DoubleSide });
  group.add(instanced(new THREE.PlaneGeometry(1, 1), mat, items, false));
}

// ------------------------------------------------------------------ festivals
/** Lamp-like materials; the sky dims them by day. */
export const glowMaterials: THREE.MeshBasicMaterial[] = [];
const glowMat = (color: string) => {
  const m = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  m.userData.base = m.color.clone();
  glowMaterials.push(m);
  return m;
};

function beads(points: THREE.Vector3[], colors: string[], size: number, rand: () => number) {
  const tmp = new THREE.Object3D();
  const items = points.map(p => {
    tmp.position.copy(p);
    tmp.scale.setScalar(size);
    tmp.updateMatrix();
    return { m: tmp.matrix.clone(), c: new THREE.Color(colors[Math.floor(rand() * colors.length)]) };
  });
  return instanced(new THREE.SphereGeometry(1, 8, 6), glowMat('#ffffff'), items, false);
}

/** A sagging string between two points, sampled every `step` metres. */
function sag(a: THREE.Vector3, b: THREE.Vector3, step: number, droop: number) {
  const n = Math.max(2, Math.round(a.distanceTo(b) / step));
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * droop;
    out.push(p);
  }
  return out;
}

/** Triangular pennants on a string. */
function bunting(group: THREE.Group, a: THREE.Vector3, b: THREE.Vector3, colors: string[]) {
  const tri = new THREE.Shape();
  tri.moveTo(-0.22, 0);
  tri.lineTo(0.22, 0);
  tri.lineTo(0, -0.5);
  const geo = new THREE.ShapeGeometry(tri);
  const points = sag(a, b, 0.6, a.distanceTo(b) * 0.06);
  const tmp = new THREE.Object3D();
  const dir = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
  const items = points.map((p, i) => {
    tmp.position.copy(p);
    tmp.rotation.set(0, dir, 0);
    tmp.updateMatrix();
    return { m: tmp.matrix.clone(), c: new THREE.Color(colors[i % colors.length]) };
  });
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide });
  group.add(instanced(geo, mat, items, false));
}

/** Hanging paper lanterns (akash kandil). */
function lanterns(group: THREE.Group, spots: THREE.Vector3[], colors: string[], rand: () => number, sway?: { baseSpots: THREE.Vector3[]; colors: string[] }) {
  const geo = new THREE.OctahedronGeometry(0.45, 0);
  const tmp = new THREE.Object3D();
  const items = spots.map(p => {
    tmp.position.copy(p);
    tmp.scale.set(1, 1.35, 1);
    tmp.updateMatrix();
    return { m: tmp.matrix.clone(), c: new THREE.Color(colors[Math.floor(rand() * colors.length)]) };
  });
  const mesh = instanced(geo, glowMat('#ffffff'), items, false);
  group.add(mesh);
  if (sway) {
    sway.baseSpots.push(...spots);
    for (const item of items) sway.colors.push('#' + item.c.getHexString());
  }
  return mesh;
}

/** Tiny shared 32x32 radial bokeh sprite for soft gulal plumes, fireworks, and light motes (~4 KB). */
function softParticleTexture() {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x + 0.5) / size * 2 - 1;
      const dy = (y + 0.5) / size * 2 - 1;
      const d = Math.min(1, Math.hypot(dx, dy));
      const a = Math.pow(1 - d, 1.75);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function disposeObjectTree(root: THREE.Object3D) {
  const disposedGeo = new Set<THREE.BufferGeometry>();
  const disposedMat = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();
  root.traverse(obj => {
    const anyObj = obj as THREE.Mesh;
    if (anyObj.geometry && !disposedGeo.has(anyObj.geometry)) {
      disposedGeo.add(anyObj.geometry);
      anyObj.geometry.dispose();
    }
    const mats = Array.isArray(anyObj.material) ? anyObj.material : anyObj.material ? [anyObj.material] : [];
    for (const mat of mats) {
      if (disposedMat.has(mat)) continue;
      disposedMat.add(mat);
      const mAny = mat as THREE.MeshBasicMaterial & THREE.PointsMaterial & THREE.ShaderMaterial;
      if (mAny.map && !disposedTex.has(mAny.map)) {
        disposedTex.add(mAny.map);
        mAny.map.dispose();
      }
      mat.dispose();
    }
  });
}

/** What festival-scenes.ts builds a look with. Everything goes in `group`, which is disposed as one. */
export type FestivalKit = {
  group: THREE.Group;
  top: number;
  lowPower: boolean;
  /** The fort is a still picture: leave out anything that only makes sense moving. */
  still: boolean;
  rand: () => number;
  /** Houses with a flat roof. */
  flatRoofs: HouseSpot[];
  /** Points along the top of the battlements, about `step` metres apart. */
  wallPoints: (step: number) => THREE.Vector3[];
  /** Points around the edges of a share of the flat roofs. */
  roofLamps: (perSide: number) => THREE.Vector3[];
  /** Festive light bulbs along roof eaves across all village houses (pitched & flat). */
  villageLights: (perSide: number) => THREE.Vector3[];
  /** Sample points along a gently drooping catenary string between two 3D points. */
  stringPoints: (a: THREE.Vector3, b: THREE.Vector3, step: number, droop?: number) => THREE.Vector3[];
  /** A lamp-like material that dims by day. */
  glow: (color: string) => THREE.MeshBasicMaterial;
  beads: (points: THREE.Vector3[], colors: string[], size: number) => THREE.InstancedMesh;
  /** Festive halo points visible after dark across wide & close views. */
  halos: (points: THREE.Vector3[], colors: string[], haloSize: number) => THREE.Points;
  bunting: (a: THREE.Vector3, b: THREE.Vector3, colors: string[]) => void;
  /** A flickering lamp or fire light, bright after dark. */
  light: (color: string, x: number, y: number, z: number) => void;
  fireworks: () => void;
  onFrame: (update: (timeSec: number, day: number) => void) => void;
};

/** The separately loaded builders, and whether the fort is standing still. */
export type FestivalScene = { build: (look: FestivalLook, kit: FestivalKit) => void; still: boolean };

export type FestivalDecor = {
  setFestival: (look: FestivalLook | null, scene?: FestivalScene) => void;
  applyDaylight: (day: number, dusk: number) => void;
  update: (timeSec: number, day: number) => void;
  dispose: () => void;
};

/**
 * Lazy-built festival decorations: ONLY the currently active festival is
 * allocated in GPU/JS memory (saving mobile RAM year-round), and switching or
 * clearing disposes the previous festival immediately.
 */
export function buildFestivals(ctx: Ctx): FestivalDecor {
  glowMaterials.length = 0;
  let activeLook: FestivalLook | null = null;
  let activeStill = false;
  let activeBuild: FestivalScene['build'] | undefined;
  let activeGroup: THREE.Group | null = null;
  let nightGroups: THREE.Object3D[] = [];
  let lights: THREE.PointLight[] = [];
  let glowList: THREE.MeshBasicMaterial[] = [];
  let updaters: Array<(t: number, day: number) => void> = [];

  const clearActive = () => {
    if (activeGroup) {
      ctx.world.remove(activeGroup);
      disposeObjectTree(activeGroup);
      activeGroup = null;
    }
    nightGroups = [];
    lights = [];
    glowList = [];
    glowMaterials.length = 0;
    updaters = [];
  };

  const buildLook = (look: FestivalLook, scene?: FestivalScene) => {
    const still = scene?.still ?? false;
    const rand = prng(73);
    const T = ctx.top;
    const wallY = T + ctx.wallHeight + 0.62;
    const g = new THREE.Group();
    const roofHouses = ctx.houses.filter(h => !h.roofed && !h.upper && rand() < (ctx.lowPower ? 0.48 : 0.85));
    const roofEdges = (h: HouseSpot, perSide: number, outset = -0.1, lift = 0.24) => {
      const out: THREE.Vector3[] = [];
      for (const face of [0, 1, 2, 3]) {
        const along = face % 2 === 0 ? h.w : h.d;
        const depth = face % 2 === 0 ? h.d : h.w;
        for (let k = 0; k < perSide; k += 1) {
          const local = new THREE.Vector3(((k + 0.5) / perSide - 0.5) * along, h.h + lift, depth / 2 + outset);
          local.applyAxisAngle(new THREE.Vector3(0, 1, 0), (face * Math.PI) / 2 + h.rot);
          out.push(new THREE.Vector3(h.x + local.x, local.y, h.z + local.z));
        }
      }
      return out;
    };
    const houseFestivalLights = (h: HouseSpot, perSide: number) => {
      const out = roofEdges(h, perSide, h.roofed ? 0.42 : 0.32, h.roofed ? 0.28 : 0.32);
      // Add pitched roof ridge crest bulbs high enough to clear the steepest roof gable.
      if (h.roofed) {
        const along = h.w > h.d ? h.w : h.d;
        const pitch = Math.min(h.w, h.d) * 0.59;
        const ridgeY = h.h + pitch + 0.32;
        const c = Math.cos(h.rot);
        const s = Math.sin(h.rot);
        for (let k = 0; k < Math.max(2, perSide); k += 1) {
          const offset = ((k + 0.5) / Math.max(2, perSide) - 0.5) * along * 0.84;
          const dx = h.w > h.d ? offset : 0;
          const dz = h.w > h.d ? 0 : offset;
          out.push(new THREE.Vector3(h.x + dx * c + dz * s, ridgeY, h.z - dx * s + dz * c));
        }
      }
      return out;
    };
    const haloBeads = (points: THREE.Vector3[], colors: string[], haloSize: number) => {
      const palette = colors.map(c => new THREE.Color(c));
      const pos = new Float32Array(points.length * 3);
      const col = new Float32Array(points.length * 3);
      const seed = new Float32Array(points.length);
      points.forEach((p, i) => {
        pos[i * 3] = p.x;
        pos[i * 3 + 1] = p.y;
        pos[i * 3 + 2] = p.z;
        palette[Math.floor(rand() * palette.length)].toArray(col, i * 3);
        seed[i] = rand();
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
      const sprite = softParticleTexture();
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uMap: { value: sprite }, uSize: { value: haloSize * 4.5 } },
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        vertexShader: [
          'attribute vec3 aColor; attribute float aSeed;',
          'uniform float uTime; uniform float uSize; varying vec3 vColor; varying float vTwinkle;',
          'void main() {',
          '  vColor = aColor;',
          '  vTwinkle = 0.84 + 0.16 * sin(uTime * 2.6 + aSeed * 31.4);',
          '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
          '  gl_PointSize = clamp(uSize * (160.0 / max(16.0, -mv.z)), 7.0, 32.0);',
          '  gl_Position = projectionMatrix * mv;',
          '}',
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D uMap; varying vec3 vColor; varying float vTwinkle;',
          'void main() {',
          '  vec2 uv = gl_PointCoord * 2.0 - 1.0;',
          '  float d2 = dot(uv, uv);',
          '  if (d2 > 1.0) discard;',
          '  float d = sqrt(d2);',
          '  vec4 tex = texture2D(uMap, gl_PointCoord);',
          '  float core = exp(-d2 * 8.5) * 1.45;',
          '  float glow = max(tex.a, 1.0 - smoothstep(0.05, 1.0, d));',
          '  float alpha = clamp(core + glow * 0.9, 0.0, 1.0) * vTwinkle;',
          '  vec3 tint = mix(vColor * 1.35, vec3(1.0, 0.98, 0.9), clamp(core, 0.0, 0.85));',
          '  gl_FragColor = vec4(tint, alpha);',
          '  #include <colorspace_fragment>',
          '}',
        ].join('\n'),
      });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = 3;
      nightGroups.push(pts);
      updaters.push(t => { mat.uniforms.uTime.value = t; });
      return pts;
    };

    /** Bursts across left, center, and right sky above the fort after dark, for Diwali and New Year. */
    const fireworks = () => {
      // Animated blooming & shimmering firework bursts in 1 batched ShaderMaterial per burst group.
      const sprite = softParticleTexture();
      const bursts = [
        // Left-side sky bursts (clearly visible on the left side of the Home viewport)
        { c: new THREE.Vector3(-96, 52, -16), r: 16, col: '#ffd54f', delay: 0.2, period: 3.1 },
        { c: new THREE.Vector3(-82, 60, -48), r: 17, col: '#ff5c93', delay: 1.4, period: 3.5 },
        { c: new THREE.Vector3(-112, 46, 16), r: 14, col: '#5ef5a8', delay: 2.2, period: 3.3 },
        // Center & right-side sky bursts above castle and village
        { c: new THREE.Vector3(-34, 54, -36), r: 15, col: '#4cc9ff', delay: 0.0, period: 3.4 },
        { c: new THREE.Vector3(24, 56, -54), r: 16, col: '#ff4f8b', delay: 0.85, period: 3.8 },
        { c: new THREE.Vector3(48, 46, -14), r: 14, col: '#ff9e42', delay: 1.7, period: 3.2 },
        { c: new THREE.Vector3(4, 64, -76), r: 18, col: '#d76bff', delay: 1.1, period: 4.0 },
        { c: new THREE.Vector3(-58, 52, 2), r: 14, col: '#ffd54f', delay: 2.6, period: 3.6 },
      ];
      const ptsPerBurst = ctx.lowPower ? 90 : 180;
      const totalPts = bursts.length * ptsPerBurst;
      const origins = new Float32Array(totalPts * 3);
      const dirs = new Float32Array(totalPts * 3);
      const colors = new Float32Array(totalPts * 3);
      const meta = new Float32Array(totalPts * 3); // radius, delay, period
      let ptr = 0;
      for (const b of bursts) {
        const col = new THREE.Color(b.col);
        for (let i = 0; i < ptsPerBurst; i += 1) {
          const u = rand() * 2 - 1;
          const a = rand() * Math.PI * 2;
          const s = Math.sqrt(1 - u * u);
          const radial = 0.65 + rand() * 0.45;
          origins[ptr * 3] = b.c.x;
          origins[ptr * 3 + 1] = b.c.y;
          origins[ptr * 3 + 2] = b.c.z;
          dirs[ptr * 3] = Math.cos(a) * s * radial;
          dirs[ptr * 3 + 1] = u * radial;
          dirs[ptr * 3 + 2] = Math.sin(a) * s * radial;
          colors[ptr * 3] = col.r;
          colors[ptr * 3 + 1] = col.g;
          colors[ptr * 3 + 2] = col.b;
          meta[ptr * 3] = b.r;
          meta[ptr * 3 + 1] = b.delay;
          meta[ptr * 3 + 2] = b.period;
          ptr += 1;
        }
      }
      const fwGeo = new THREE.BufferGeometry();
      fwGeo.setAttribute('position', new THREE.BufferAttribute(origins, 3));
      fwGeo.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3));
      fwGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      fwGeo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 3));
      const fwMat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 1.4 }, uMap: { value: sprite }, uSize: { value: ctx.lowPower ? 14 : 18 } },
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        vertexShader: [
          'attribute vec3 aDir; attribute vec3 aColor; attribute vec3 aMeta;',
          'uniform float uTime; uniform float uSize; varying vec3 vColor; varying float vAlpha;',
          'void main() {',
          '  float p = fract((uTime + aMeta.y) / aMeta.z);',
          '  float expand = 1.0 - pow(1.0 - min(1.0, p * 1.35), 3.0);',
          '  vec3 pos = position + aDir * (aMeta.x * expand) - vec3(0.0, aMeta.x * 0.24 * p * p, 0.0);',
          '  float twinkle = 0.72 + 0.28 * sin(uTime * 11.0 + aMeta.y * 9.0 + aDir.x * 14.0);',
          '  vAlpha = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.45, 1.0, p)) * twinkle;',
          '  vColor = aColor;',
          '  vec4 mv = modelViewMatrix * vec4(pos, 1.0);',
          '  gl_PointSize = clamp(uSize * (160.0 / max(20.0, -mv.z)) * (1.15 - p * 0.45), 3.0, 26.0);',
          '  gl_Position = projectionMatrix * mv;',
          '}',
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D uMap; varying vec3 vColor; varying float vAlpha;',
          'void main() {',
          '  vec4 tex = texture2D(uMap, gl_PointCoord);',
          '  if (tex.a < 0.02) discard;',
          '  gl_FragColor = vec4(vColor * (1.15 + tex.a * 0.4), tex.a * vAlpha);',
          '}',
        ].join('\n'),
      });
      const fwPoints = new THREE.Points(fwGeo, fwMat);
      fwPoints.frustumCulled = false;
      fwPoints.renderOrder = 4;
      g.add(fwPoints);
      nightGroups.push(fwPoints);
      updaters.push(t => { fwMat.uniforms.uTime.value = t; });
    };

    if (look === 'diwali') {
      const diyas = [...wallTopPoints(ctx, ctx.lowPower ? 2.4 : 1.6, wallY - 0.1), ...roofHouses.flatMap(h => roofEdges(h, ctx.lowPower ? 2 : 3))];
      g.add(beads(diyas, ['#ffb347', '#ffa133', '#ffd56b'], 0.22, rand));
      lanterns(g, [
        new THREE.Vector3(-4, T + 10.2, 29.2), new THREE.Vector3(0, T + 10.4, 29.2), new THREE.Vector3(4, T + 10.2, 29.2),
        ...Array.from({ length: 6 }, (_, i) => new THREE.Vector3(-34 + Math.cos((i / 6) * Math.PI * 2 + 0.5) * 4.5, 3.6, 52 + Math.sin((i / 6) * Math.PI * 2 + 0.5) * 4.5)),
      ], ['#ff7043', '#ffca28', '#ec407a', '#ab47bc'], rand);

      // Gate courtyard Rangoli rings.
      const rings = ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#fb8c00'];
      const segs = ctx.lowPower ? 24 : 36;
      rings.forEach((c, i) => {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.4 + i * 0.45, 0.82 + i * 0.45, segs), new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(0, T + 0.08 + i * 0.002, 17);
        g.add(ring);
      });

      // Rising floating golden sky-lanterns (kandeel) using 1 InstancedMesh.
      const skyCount = ctx.lowPower ? 10 : 20;
      const skySeeds = Array.from({ length: skyCount }, () => ({
        x: (rand() - 0.5) * 140,
        z: -45 + rand() * 140,
        y0: T + 3 + rand() * 28,
        speed: 1.4 + rand() * 1.4,
        phase: rand() * Math.PI * 2,
        scale: 0.75 + rand() * 0.55,
      }));
      const kandeelGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.75, 6);
      const kandeelMat = glowMat('#ffb74d');
      const kandeelMesh = new THREE.InstancedMesh(kandeelGeo, kandeelMat, skyCount);
      kandeelMesh.frustumCulled = false;
      const tmp = new THREE.Object3D();
      for (let i = 0; i < skyCount; i += 1) {
        const s = skySeeds[i];
        tmp.position.set(s.x, s.y0, s.z);
        tmp.scale.setScalar(s.scale);
        tmp.updateMatrix();
        kandeelMesh.setMatrixAt(i, tmp.matrix);
        kandeelMesh.setColorAt(i, new THREE.Color(i % 3 === 0 ? '#ffd56b' : '#ff9838'));
      }
      kandeelMesh.instanceMatrix.needsUpdate = true;
      if (kandeelMesh.instanceColor) kandeelMesh.instanceColor.needsUpdate = true;
      if (!still) g.add(kandeelMesh);
      nightGroups.push(kandeelMesh);

      if (!still) fireworks();

      const baseLights: Array<[number, number, number]> = [[0, T + 4, 22], [-34, 4, 52], [0, T + 4, 0]];
      for (const [x, y, z] of baseLights) {
        const l = new THREE.PointLight('#ffae55', 0, 48, 1.5);
        l.position.set(x, y, z);
        g.add(l);
        lights.push(l);
      }

      updaters.push((t, day) => {
        for (let i = 0; i < skyCount; i += 1) {
          const s = skySeeds[i];
          const rise = ((t * s.speed + s.phase * 6) % 34);
          tmp.position.set(s.x + Math.sin(t * 0.7 + s.phase) * 2.4, s.y0 + rise, s.z + Math.cos(t * 0.6 + s.phase) * 2.0);
          tmp.rotation.set(0, t * 0.4 + s.phase, Math.sin(t + s.phase) * 0.08);
          tmp.scale.setScalar(s.scale * (0.9 + 0.1 * Math.sin(t * 2 + s.phase)));
          tmp.updateMatrix();
          kandeelMesh.setMatrixAt(i, tmp.matrix);
        }
        kandeelMesh.instanceMatrix.needsUpdate = true;
        const flicker = 0.88 + 0.12 * Math.sin(t * 6.5);
        const dusk = 1 - day;
        for (const l of lights) l.intensity = 68 * Math.max(0.18, dusk) * flicker;
      });
    } else if (look === 'holi') {
      const colours = ['#ff3d9a', '#ffb81c', '#2dd466', '#00c8e6', '#9b5cff', '#ff7433'];
      const sprite = softParticleTexture();
      const origins: Array<[number, number, number, number]> = [
        [-34, 2, 52, 12], [-20, 2, 76, 10], [0, T + 1.5, 22, 11],
        [-10, T + 1.5, 8, 9], [14, T + 1.5, 12, 9], [36, 2, 56, 11],
        [-52, 2, 86, 10], [8, 2, 114, 12],
      ];
      const count = ctx.lowPower ? 120 : 256;
      const basePos = new Float32Array(count * 3);
      const phases = new Float32Array(count * 3); // spread, speed, phase
      const pCols = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        const [ox, oy, oz, r] = origins[i % origins.length];
        const angle = rand() * Math.PI * 2;
        const dist = rand() * r;
        basePos[i * 3] = ox + Math.cos(angle) * dist;
        basePos[i * 3 + 1] = oy + rand() * 3.5;
        basePos[i * 3 + 2] = oz + Math.sin(angle) * dist;
        phases[i * 3] = 3.5 + rand() * 5.5;
        phases[i * 3 + 1] = 0.28 + rand() * 0.35;
        phases[i * 3 + 2] = rand() * Math.PI * 2;
        const c = new THREE.Color(colours[Math.floor(rand() * colours.length)]);
        pCols[i * 3] = c.r;
        pCols[i * 3 + 1] = c.g;
        pCols[i * 3 + 2] = c.b;
      }
      const gulalGeo = new THREE.BufferGeometry();
      gulalGeo.setAttribute('position', new THREE.BufferAttribute(basePos, 3));
      gulalGeo.setAttribute('aMeta', new THREE.BufferAttribute(phases, 3));
      gulalGeo.setAttribute('aColor', new THREE.BufferAttribute(pCols, 3));
      const gulalMat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 2.0 }, uMap: { value: sprite }, uScale: { value: ctx.lowPower ? 190 : 240 } },
        transparent: true,
        depthWrite: false,
        vertexShader: [
          'attribute vec3 aMeta; attribute vec3 aColor;',
          'uniform float uTime; uniform float uScale; varying vec3 vColor; varying float vAlpha;',
          'void main() {',
          '  float cycle = fract(uTime * aMeta.y * 0.45 + aMeta.z * 0.159);',
          '  float swirl = uTime * 0.7 + aMeta.z;',
          '  vec3 pos = position + vec3(cos(swirl) * 2.4, cycle * aMeta.x * 2.4, sin(swirl) * 2.4);',
          '  vAlpha = sin(cycle * 3.14159) * 0.62;',
          '  vColor = aColor;',
          '  vec4 mv = modelViewMatrix * vec4(pos, 1.0);',
          '  gl_PointSize = clamp(uScale * (14.0 / max(18.0, -mv.z)) * (0.7 + cycle * 0.65), 10.0, 96.0);',
          '  gl_Position = projectionMatrix * mv;',
          '}',
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D uMap; varying vec3 vColor; varying float vAlpha;',
          'void main() {',
          '  vec4 tex = texture2D(uMap, gl_PointCoord);',
          '  if (tex.a < 0.02) discard;',
          '  gl_FragColor = vec4(vColor, tex.a * vAlpha);',
          '}',
        ].join('\n'),
      });
      const gulal = new THREE.Points(gulalGeo, gulalMat);
      gulal.frustumCulled = false;
      gulal.renderOrder = 3;
      if (!still) g.add(gulal);

      // Courtyard and town square gulal splashes (1 InstancedMesh).
      const splash = new THREE.CircleGeometry(1, ctx.lowPower ? 10 : 14);
      const tmp = new THREE.Object3D();
      const items: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
      for (let i = 0; i < (ctx.lowPower ? 75 : 160); i += 1) {
        const inFort = rand() < 0.34;
        const x = inFort ? (rand() - 0.5) * 48 : (rand() - 0.5) * 210;
        const z = inFort ? -18 + rand() * 38 : 32 + rand() * 140;
        if (!inFort && inHouse(ctx.houses, x, z, 0.2)) continue;
        tmp.position.set(x, inFort ? T + 0.09 : 0.08, z);
        tmp.rotation.set(-Math.PI / 2, 0, rand() * Math.PI);
        tmp.scale.setScalar(1.1 + rand() * 2.5);
        tmp.updateMatrix();
        items.push({ m: tmp.matrix.clone(), c: new THREE.Color(colours[Math.floor(rand() * colours.length)]) });
      }
      g.add(instanced(splash, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), items, false));

      updaters.push(t => {
        gulalMat.uniforms.uTime.value = t;
      });
    } else if (look === 'tricolour') {
      // Shared waveable cloth geometry for all Indian Tricolour bastion & keep flags.
      const segX = ctx.lowPower ? 8 : 12;
      const stripeGeo = new THREE.PlaneGeometry(3.2, 0.68, segX, 1);
      stripeGeo.translate(1.6, 0, 0);
      const baseX = new Float32Array(stripeGeo.attributes.position.count);
      for (let i = 0; i < baseX.length; i += 1) baseX[i] = stripeGeo.attributes.position.getX(i);

      const poleGeo = new THREE.CylinderGeometry(0.07, 0.09, 6.4, 7);
      const poleMat = new THREE.MeshStandardMaterial({ color: '#d8d2c4', roughness: 0.45 });
      const matSaffron = new THREE.MeshStandardMaterial({ color: '#ff9933', roughness: 0.85, side: THREE.DoubleSide });
      const matWhite = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide });
      const matGreen = new THREE.MeshStandardMaterial({ color: '#138808', roughness: 0.85, side: THREE.DoubleSide });
      const chakraGeo = new THREE.RingGeometry(0.16, 0.25, 20);
      const chakraMat = new THREE.MeshBasicMaterial({ color: '#000080', side: THREE.DoubleSide });

      const addFlag = (x: number, y: number, z: number, rot: number, scale = 1) => {
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(x, y + 3.2 * scale, z);
        pole.scale.setScalar(scale);
        g.add(pole);
        const flag = new THREE.Group();
        flag.position.set(x, y + 5.4 * scale, z);
        flag.rotation.y = rot;
        flag.scale.setScalar(scale);
        const top = new THREE.Mesh(stripeGeo, matSaffron);
        top.position.set(0, 0.68, 0);
        const mid = new THREE.Mesh(stripeGeo, matWhite);
        const bot = new THREE.Mesh(stripeGeo, matGreen);
        bot.position.set(0, -0.68, 0);
        const chakra = new THREE.Mesh(chakraGeo, chakraMat);
        chakra.position.set(1.6, 0, 0.02);
        flag.add(top, mid, bot, chakra);
        g.add(flag);
      };

      for (const [x, z] of ctx.wall) addFlag(x, T + 9.4, z, rand() * 0.45);
      addFlag(0, T + 18, -12, 0.25, 1.35);

      const tri = ['#ff9933', '#ffffff', '#138808'];
      bunting(g, new THREE.Vector3(-6.5, T + 9.5, 29), new THREE.Vector3(6.5, T + 9.5, 29), tri);
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const b = ((i + 1) / 6) * Math.PI * 2;
        bunting(g, new THREE.Vector3(-34 + Math.cos(a) * 9, 3.6, 52 + Math.sin(a) * 9), new THREE.Vector3(-34 + Math.cos(b) * 9, 3.6, 52 + Math.sin(b) * 9), tri);
      }
      for (let z = 96; z < 170; z += 18) bunting(g, new THREE.Vector3(1, 4.2, z), new THREE.Vector3(11, 4.2, z), tri);

      updaters.push(t => {
        const pos = stripeGeo.attributes.position;
        for (let i = 0; i < pos.count; i += 1) {
          const u = baseX[i] / 3.2;
          pos.setZ(i, Math.sin(u * 5.2 - t * 4.2) * 0.24 * u);
        }
        pos.needsUpdate = true;
        stripeGeo.computeVertexNormals();
      });
    } else if (look === 'lights') {
      const strands = [...wallTopPoints(ctx, ctx.lowPower ? 1.4 : 0.9, wallY + 0.62), ...roofHouses.slice(0, Math.floor(roofHouses.length * 0.6)).flatMap(h => roofEdges(h, ctx.lowPower ? 3 : 5))];
      g.add(beads(strands, ['#fff4c2', '#ffe08a', '#ffd27a', '#fff9e3'], 0.3, rand));
    } else if (look === 'eid') {
      const ew = ['#2e7d32', '#ffffff', '#43a047'];
      const spots = [
        ...Array.from({ length: 8 }, (_, i) => new THREE.Vector3(-34 + Math.cos((i / 8) * Math.PI * 2 + 0.4) * 4.8, 3.6, 52 + Math.sin((i / 8) * Math.PI * 2 + 0.4) * 4.8)),
        new THREE.Vector3(-4, T + 10.2, 29.2), new THREE.Vector3(0, T + 10.8, 29.2), new THREE.Vector3(4, T + 10.2, 29.2),
      ];
      const sway: { baseSpots: THREE.Vector3[]; colors: string[] } = { baseSpots: [], colors: [] };
      const lanternMesh = lanterns(g, spots, ['#a5d6a7', '#fffde7', '#81c784', '#ffd97d'], rand, sway);

      // Golden crescent & star over the main gate arch.
      const crescent = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.35, 24, 1, Math.PI * 0.25, Math.PI * 1.42), glowMat('#ffd97d'));
      crescent.position.set(0, T + 13.4, 28.6);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), glowMat('#fff4c2'));
      star.position.set(0.45, T + 13.6, 28.6);
      g.add(crescent, star);

      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const b = ((i + 1) / 6) * Math.PI * 2;
        bunting(g, new THREE.Vector3(-34 + Math.cos(a) * 9, 3.8, 52 + Math.sin(a) * 9), new THREE.Vector3(-34 + Math.cos(b) * 9, 3.8, 52 + Math.sin(b) * 9), ew);
      }
      g.add(beads(wallTopPoints(ctx, ctx.lowPower ? 1.8 : 1.2, wallY + 0.62), ['#c8e6c9', '#ffffff', '#ffe599'], 0.11, rand));

      const tmp = new THREE.Object3D();
      updaters.push(t => {
        for (let i = 0; i < sway.baseSpots.length; i += 1) {
          const p = sway.baseSpots[i];
          tmp.position.set(p.x + Math.sin(t * 1.6 + i) * 0.14, p.y + Math.cos(t * 1.2 + i) * 0.08, p.z);
          tmp.rotation.set(0, t * 0.5 + i, Math.sin(t * 1.6 + i) * 0.12);
          tmp.scale.set(1, 1.35, 1);
          tmp.updateMatrix();
          lanternMesh.setMatrixAt(i, tmp.matrix);
        }
        lanternMesh.instanceMatrix.needsUpdate = true;
        star.rotation.y = t * 0.9;
      });
    }

    scene?.build(look, {
      group: g,
      top: T,
      lowPower: ctx.lowPower,
      still,
      rand,
      flatRoofs: ctx.houses.filter(h => !h.roofed && !h.upper),
      wallPoints: step => wallTopPoints(ctx, step, wallY + 0.96),
      roofLamps: perSide => roofHouses.flatMap(h => roofEdges(h, perSide)),
      villageLights: perSide =>
        ctx.houses
          .filter((_, idx) => (ctx.lowPower ? idx % 3 === 0 : idx % 2 === 0))
          .flatMap(h => houseFestivalLights(h, perSide)),
      stringPoints: (a, b, step, droop = a.distanceTo(b) * 0.06) => sag(a, b, step, droop),
      glow: glowMat,
      beads: (points, colors, size) => beads(points, colors, size, rand),
      halos: (points, colors, haloSize) => haloBeads(points, colors, haloSize),
      bunting: (a, b, colors) => bunting(g, a, b, colors),
      light: (color, x, y, z) => {
        const l = new THREE.PointLight(color, 0, 88, 1.15);
        l.position.set(x, y, z);
        g.add(l);
        lights.push(l);
        updaters.push((t, day) => { l.intensity = 120 * Math.max(0.22, 1 - day) * (0.9 + 0.06 * Math.sin(t * 7 + x) + 0.04 * Math.sin(t * 17 + z)); });
      },
      fireworks,
      onFrame: update => { updaters.push(update); },
    });

    glowList = glowMaterials.splice(0);
    activeGroup = g;
    ctx.world.add(g);
  };

  return {
    setFestival(look, scene) {
      const still = scene?.still ?? false;
      if (look === activeLook && (!look || (still === activeStill && scene?.build === activeBuild))) return;
      clearActive();
      activeLook = look;
      activeStill = still;
      activeBuild = scene?.build;
      if (look) buildLook(look, scene);
    },
    applyDaylight(day, dusk) {
      for (const group of nightGroups) group.visible = day < 0.68;
      for (const light of lights) light.intensity = 68 * Math.max(0.18, dusk);
      for (const m of glowList) {
        m.color.copy(m.userData.base as THREE.Color).multiplyScalar(THREE.MathUtils.lerp(1.35, 0.68, day));
      }
    },
    update(timeSec, day) {
      for (const fn of updaters) fn(timeSec, day);
    },
    dispose() {
      clearActive();
      activeLook = null;
    },
  };
}

// ------------------------------------------------------------------ rain
/** Still streaks of rain over the whole scene. */
export function buildRain(ctx: Ctx) {
  const rand = prng(91);
  const n = ctx.lowPower ? 1400 : 4200;
  const pts: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const x = (rand() - 0.5) * 420;
    const y = rand() * 150;
    const z = -140 + rand() * 360;
    pts.push(x, y, z, x + 0.25, y - 2.6, z + 0.1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#c9d6e8', transparent: true, opacity: 0.32, depthWrite: false }));
  rain.visible = false;
  rain.frustumCulled = false;
  ctx.world.add(rain);
  return rain;
}
