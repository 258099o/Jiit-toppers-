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
function lanterns(group: THREE.Group, spots: THREE.Vector3[], colors: string[], rand: () => number) {
  const geo = new THREE.OctahedronGeometry(0.45, 0);
  for (const p of spots) {
    const m = new THREE.Mesh(geo, glowMat(colors[Math.floor(rand() * colors.length)]));
    m.position.copy(p);
    m.scale.set(1, 1.35, 1);
    group.add(m);
  }
}

function tricolourFlag(group: THREE.Group, x: number, y: number, z: number, rot: number) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6, 8), new THREE.MeshStandardMaterial({ color: '#d8d2c4', roughness: 0.5 }));
  pole.position.set(x, y + 3, z);
  group.add(pole);
  const flag = new THREE.Group();
  flag.position.set(x, y + 5.3, z);
  flag.rotation.y = rot;
  const stripe = (color: string, oy: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.6), new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide }));
    m.position.set(1.35, oy, 0);
    flag.add(m);
  };
  stripe('#ff9933', 0.6);
  stripe('#ffffff', 0);
  stripe('#138808', -0.6);
  const chakra = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.24, 24), new THREE.MeshBasicMaterial({ color: '#000080', side: THREE.DoubleSide }));
  chakra.position.set(1.35, 0, 0.01);
  flag.add(chakra);
  group.add(flag);
}

/** A frozen burst of fireworks high over the fort. */
function fireworkBurst(group: THREE.Group, centre: THREE.Vector3, radius: number, color: string, rand: () => number) {
  const pts: number[] = [];
  for (let i = 0; i < 260; i += 1) {
    const u = rand() * 2 - 1;
    const a = rand() * Math.PI * 2;
    const r = radius * (0.75 + rand() * 0.25);
    const s = Math.sqrt(1 - u * u);
    pts.push(centre.x + Math.cos(a) * s * r, centre.y + u * r - (1 - Math.abs(u)) * radius * 0.08, centre.z + Math.sin(a) * s * r);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  group.add(new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 2.4, sizeAttenuation: false, toneMapped: false, transparent: true, opacity: 0.95, fog: false })));
}

export type FestivalDecor = {
  groups: Record<FestivalLook, THREE.Group>;
  /** Fireworks only show after dark. */
  night: THREE.Group[];
  lights: THREE.PointLight[];
  /** Lamp materials to dim by day. */
  glows: THREE.MeshBasicMaterial[];
};

export function buildFestivals(ctx: Ctx): FestivalDecor {
  glowMaterials.length = 0;
  const rand = prng(73);
  const T = ctx.top;
  const wallY = T + ctx.wallHeight + 0.62;
  const groups = {
    diwali: new THREE.Group(),
    holi: new THREE.Group(),
    tricolour: new THREE.Group(),
    lights: new THREE.Group(),
    eid: new THREE.Group(),
  } satisfies Record<FestivalLook, THREE.Group>;
  const night: THREE.Group[] = [];
  const lights: THREE.PointLight[] = [];
  const roofHouses = ctx.houses.filter(h => !h.roofed && !h.upper && rand() < (ctx.lowPower ? 0.6 : 0.9));
  const roofEdges = (h: HouseSpot, perSide: number) => {
    const out: THREE.Vector3[] = [];
    for (const face of [0, 1, 2, 3]) {
      const along = face % 2 === 0 ? h.w : h.d;
      const depth = face % 2 === 0 ? h.d : h.w;
      for (let k = 0; k < perSide; k += 1) {
        const local = new THREE.Vector3(((k + 0.5) / perSide - 0.5) * along, h.h + 0.12, depth / 2 - 0.1);
        local.applyAxisAngle(new THREE.Vector3(0, 1, 0), (face * Math.PI) / 2 + h.rot);
        out.push(new THREE.Vector3(h.x + local.x, local.y, h.z + local.z));
      }
    }
    return out;
  };

  // Diwali: diyas on every wall top and roof edge, lanterns, rangoli, fireworks.
  {
    const g = groups.diwali;
    const diyas = [...wallTopPoints(ctx, 1.6, wallY - 0.1), ...roofHouses.flatMap(h => roofEdges(h, 3))];
    g.add(beads(diyas, ['#ffb347', '#ffa133', '#ffc766'], 0.22, rand));
    lanterns(g, [
      new THREE.Vector3(-4, T + 10.2, 29.2), new THREE.Vector3(0, T + 10.4, 29.2), new THREE.Vector3(4, T + 10.2, 29.2),
      ...Array.from({ length: 6 }, (_, i) => new THREE.Vector3(-34 + Math.cos((i / 6) * Math.PI * 2 + 0.5) * 4.5, 3.6, 52 + Math.sin((i / 6) * Math.PI * 2 + 0.5) * 4.5)),
    ], ['#ff7043', '#ffca28', '#ec407a', '#ab47bc'], rand);
    // Rangoli inside the gate: rings of colour on the paving.
    const rings = ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#fb8c00'];
    rings.forEach((c, i) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.4 + i * 0.45, 0.82 + i * 0.45, 40), new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, T + 0.08 + i * 0.002, 17);
      g.add(ring);
    });
    const fw = new THREE.Group();
    fireworkBurst(fw, new THREE.Vector3(-34, 62, -30), 11, '#ffd54f', rand);
    fireworkBurst(fw, new THREE.Vector3(22, 72, -56), 14, '#ff4081', rand);
    fireworkBurst(fw, new THREE.Vector3(56, 56, -12), 9, '#69f0ae', rand);
    fireworkBurst(fw, new THREE.Vector3(-66, 68, 4), 12, '#ffab40', rand);
    fireworkBurst(fw, new THREE.Vector3(2, 84, -92), 16, '#e040fb', rand);
    fireworkBurst(fw, new THREE.Vector3(-20, 48, 60), 8, '#40c4ff', rand);
    g.add(fw);
    night.push(fw);
    for (const [x, y, z] of [[0, T + 4, 22], [-34, 4, 52], [0, T + 4, 0]] as const) {
      const l = new THREE.PointLight('#ffae55', 0, 40, 1.6);
      l.position.set(x, y, z);
      g.add(l);
      lights.push(l);
    }
  }

  // Holi: clouds of gulal and splashes of colour in the streets and courtyards.
  {
    const g = groups.holi;
    const colours = ['#ff4fa3', '#3cc45a', '#ffd23f', '#3f8cff', '#9b5cff', '#ff8a2a', '#00c2c7'];
    const puff = new THREE.IcosahedronGeometry(1, 2);
    const spots: Array<[number, number, number, number]> = [
      [-34, 3, 52, 7], [-28, 2.5, 60, 5], [-40, 3, 46, 5], [6, 2.5, 110, 6], [4, 3, 140, 5], [0, T + 3, 14, 6],
      [-8, T + 2.5, 4, 4], [10, T + 2.5, 8, 4], [36, 3, 54, 6], [-60, 2.5, 80, 5], [50, 2.5, 100, 5], [-14, 2.5, 120, 5],
    ];
    for (const [x, y, z, r] of spots) {
      for (let k = 0; k < 3; k += 1) {
        const m = new THREE.Mesh(puff, new THREE.MeshBasicMaterial({ color: colours[Math.floor(rand() * colours.length)], transparent: true, opacity: 0.4, depthWrite: false }));
        m.position.set(x + (rand() - 0.5) * r, y + rand() * 2.5, z + (rand() - 0.5) * r);
        m.scale.setScalar(r * (0.45 + rand() * 0.4));
        g.add(m);
      }
    }
    const splash = new THREE.CircleGeometry(1, 16);
    const tmp = new THREE.Object3D();
    const items: Array<{ m: THREE.Matrix4; c: THREE.Color }> = [];
    for (let i = 0; i < (ctx.lowPower ? 90 : 200); i += 1) {
      const inFort = rand() < 0.3;
      const x = inFort ? (rand() - 0.5) * 50 : (rand() - 0.5) * 220;
      const z = inFort ? -20 + rand() * 40 : 30 + rand() * 150;
      if (!inFort && inHouse(ctx.houses, x, z, 0.2)) continue;
      tmp.position.set(x, inFort ? T + 0.09 : 0.08, z);
      tmp.rotation.set(-Math.PI / 2, 0, rand() * Math.PI);
      tmp.scale.setScalar(1 + rand() * 2.6);
      tmp.updateMatrix();
      items.push({ m: tmp.matrix.clone(), c: new THREE.Color(colours[Math.floor(rand() * colours.length)]) });
    }
    g.add(instanced(splash, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), items, false));
  }

  // Republic Day / Independence Day: the tricolour on the bastions and bunting below.
  {
    const g = groups.tricolour;
    for (const [x, z] of ctx.wall) tricolourFlag(g, x, T + 9.4, z, rand() * 0.6);
    const tri = ['#ff9933', '#ffffff', '#138808'];
    bunting(g, new THREE.Vector3(-6.5, T + 9.5, 29), new THREE.Vector3(6.5, T + 9.5, 29), tri);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const b = ((i + 1) / 6) * Math.PI * 2;
      bunting(g, new THREE.Vector3(-34 + Math.cos(a) * 9, 3.6, 52 + Math.sin(a) * 9), new THREE.Vector3(-34 + Math.cos(b) * 9, 3.6, 52 + Math.sin(b) * 9), tri);
    }
    for (let z = 96; z < 170; z += 18) bunting(g, new THREE.Vector3(1, 4.2, z), new THREE.Vector3(11, 4.2, z), tri);
  }

  // Fairy lights and marigold garlands (Christmas, New Year, Gurpurab, Dussehra...).
  {
    const g = groups.lights;
    const strands = [...wallTopPoints(ctx, 0.9, wallY + 0.62), ...roofHouses.slice(0, Math.floor(roofHouses.length * 0.6)).flatMap(h => roofEdges(h, 5))];
    g.add(beads(strands, ['#fff4c2', '#ffe08a', '#ffd27a', '#fff9e3'], 0.1, rand));
    const marigold = sag(new THREE.Vector3(-6.5, T + 10.6, 29.4), new THREE.Vector3(6.5, T + 10.6, 29.4), 0.28, 1.6);
    g.add(beads(marigold, ['#f7a400', '#ff8f00', '#ffc400'], 0.22, rand));
    const marigold2 = sag(new THREE.Vector3(-6.5, T + 9.8, 29.4), new THREE.Vector3(6.5, T + 9.8, 29.4), 0.28, 2.4);
    g.add(beads(marigold2, ['#f7a400', '#ff8f00', '#ffc400'], 0.22, rand));
  }

  // Eid: green and white lanterns and bunting in the bazaar and at the gate.
  {
    const g = groups.eid;
    const ew = ['#2e7d32', '#ffffff', '#43a047'];
    lanterns(g, [
      ...Array.from({ length: 8 }, (_, i) => new THREE.Vector3(-34 + Math.cos((i / 8) * Math.PI * 2 + 0.4) * 4.8, 3.6, 52 + Math.sin((i / 8) * Math.PI * 2 + 0.4) * 4.8)),
      new THREE.Vector3(-4, T + 10.2, 29.2), new THREE.Vector3(4, T + 10.2, 29.2),
    ], ['#a5d6a7', '#fffde7', '#81c784'], rand);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const b = ((i + 1) / 6) * Math.PI * 2;
      bunting(g, new THREE.Vector3(-34 + Math.cos(a) * 9, 3.8, 52 + Math.sin(a) * 9), new THREE.Vector3(-34 + Math.cos(b) * 9, 3.8, 52 + Math.sin(b) * 9), ew);
    }
    g.add(beads(wallTopPoints(ctx, 1.2, wallY + 0.62), ['#c8e6c9', '#ffffff'], 0.1, rand));
  }

  for (const g of Object.values(groups)) {
    g.visible = false;
    ctx.world.add(g);
  }
  return { groups, night, lights, glows: glowMaterials.splice(0) };
}

// ------------------------------------------------------------------ rain
/** Still streaks of rain over the whole scene. */
export function buildRain(ctx: Ctx) {
  const rand = prng(91);
  const n = ctx.lowPower ? 1800 : 5200;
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
