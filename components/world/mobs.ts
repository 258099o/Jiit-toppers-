import * as THREE from 'three';
import { townActivity } from '@/lib/world/town-clock.mjs';
import { inHouse, wallTopPoints, type Ctx } from './life';
import { prng } from './textures';

/**
 * Things that move about the fort world: townsfolk walking the road, streets
 * and courtyards, guards pacing the walls, cows, dogs and camels, kites
 * circling over the fort and pigeons over the roofs. Every position is a pure
 * function of time, so frames can be skipped freely and nothing drifts.
 * At night most townsfolk go indoors and the birds roost.
 */

export type Mobs = {
  group: THREE.Group;
  /** Place everything for time t (seconds). */
  update: (t: number) => void;
  /** 0 = night, 1 = full day: who is out and about. */
  setDaylight: (day: number) => void;
  /** The hour in India (0 to 24): townsfolk keep a real day, asleep indoors late at night. */
  setHour: (hour: number) => void;
};

// Homespun wool and linen; hoods and hair (see life.ts).
const CLOTHES = ['#5b4a3a', '#6e5a43', '#4a5560', '#7a2a2a', '#3f4a36', '#8a7a5a', '#594e6b', '#a39b86', '#2f3640', '#734c2f'];
const SKIN = ['#e0b896', '#c99a74', '#b07d58', '#8d5a3b', '#d6a985'];
const TURBAN = ['#3b2a1f', '#2a221c', '#5a4632', '#6d665c', '#1d1a17'];
/** House colours for the watch and the riders: crimson, old gold, night blue, iron grey. */
const HOUSES = ['#7a1f24', '#a8812c', '#24324f', '#3d4148'];

/** A walk along a polyline: there and back again (ping-pong), or round a loop. */
class Route {
  readonly pts: THREE.Vector3[];
  readonly cum: number[] = [0];
  readonly length: number;
  constructor(pts: THREE.Vector3[], readonly loop: boolean) {
    this.pts = loop ? [...pts, pts[0]] : pts;
    for (let i = 1; i < this.pts.length; i += 1) this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    this.length = Math.max(0.001, this.cum[this.cum.length - 1]);
  }
  /** Position and heading at distance d travelled (d grows forever). */
  at(d: number, out: THREE.Vector3): number {
    let s = d % (this.loop ? this.length : this.length * 2);
    let back = false;
    if (!this.loop && s > this.length) {
      s = this.length * 2 - s;
      back = true;
    }
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < s) i += 1;
    const a = this.pts[i - 1];
    const b = this.pts[i];
    const seg = this.cum[i] - this.cum[i - 1] || 1;
    out.copy(a).lerp(b, (s - this.cum[i - 1]) / seg);
    const heading = Math.atan2(b.x - a.x, b.z - a.z);
    return back ? heading + Math.PI : heading;
  }
}

type Walker = { route: Route; speed: number; offset: number; scale: number; nightOwl: boolean; pause: number };

export function buildMobs(ctx: Ctx): Mobs {
  const group = new THREE.Group();
  const rand = prng(97);
  const T = ctx.top;
  const dense = ctx.lowPower ? 0.5 : 1;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // ---------------------------------------------------------------- routes
  const walkers: Walker[] = [];
  const addWalker = (route: Route, opts: Partial<Walker> = {}) =>
    walkers.push({ route, speed: 1.05 + rand() * 0.45, offset: rand() * route.length * 2, scale: 0.9 + rand() * 0.2, nightOwl: false, pause: 0, ...opts });

  // The road and ramp: from the city up through the gate into the fort.
  for (let i = 0; i < 26 * dense; i += 1) {
    const lane = (rand() - 0.5) * 3.2;
    addWalker(new Route([v(6 + lane, 0.2, 172), v(6 + lane, 0.2, 86), v(6 + lane * 0.9, 0.42, 82), v(lane * 0.6, T + 0.42, 30), v(lane * 0.8, T + 0.05, 22)], false), { nightOwl: rand() < 0.2 });
  }

  // City lanes: short walks between gaps in the houses, checked clear of walls.
  const clear = (a: THREE.Vector3, b: THREE.Vector3) => {
    const n = Math.ceil(a.distanceTo(b) / 1.2);
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      if (inHouse(ctx.houses, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, 0.5)) return false;
    }
    return true;
  };
  const inCity = (x: number, z: number) => !((x / 64) ** 2 + ((z + 8) / 54) ** 2 < 1.15) && Math.hypot(x, z - 40) < 165;
  let lanes = 0;
  let tries = 0;
  while (lanes < 70 * dense && tries < 4000) {
    tries += 1;
    const start = v((rand() - 0.5) * 300, 0.05, -40 + rand() * 225);
    if (!inCity(start.x, start.z) || inHouse(ctx.houses, start.x, start.z, 0.5)) continue;
    const pts = [start];
    for (let k = 0; k < 4; k += 1) {
      const last = pts[pts.length - 1];
      let found: THREE.Vector3 | null = null;
      for (let j = 0; j < 12 && !found; j += 1) {
        const a = rand() * Math.PI * 2;
        const d = 6 + rand() * 12;
        const next = v(last.x + Math.cos(a) * d, 0.05, last.z + Math.sin(a) * d);
        if (inCity(next.x, next.z) && clear(last, next)) found = next;
      }
      if (!found) break;
      pts.push(found);
    }
    if (pts.length < 3) continue;
    addWalker(new Route(pts, false), { speed: 0.9 + rand() * 0.5, nightOwl: rand() < 0.15 });
    lanes += 1;
  }

  // Bazaar shoppers strolling between stalls; courtyards inside the fort.
  for (let i = 0; i < 16 * dense; i += 1) {
    const a = rand() * Math.PI * 2;
    const b = a + (rand() - 0.5) * 2.4;
    const r1 = 3 + rand() * 4.5;
    const r2 = 3 + rand() * 4.5;
    addWalker(new Route([v(-34 + Math.cos(a) * r1, 0.27, 52 + Math.sin(a) * r1), v(-34 + Math.cos(b) * r2, 0.27, 52 + Math.sin(b) * r2)], false), { speed: 0.7 + rand() * 0.3, pause: 0.35 });
  }
  const yards: Array<[number, number]> = [[-6, 18], [2, 16], [0, 8], [-8, 2], [12, -4], [6, -16]];
  for (const [x, z] of yards) {
    for (let i = 0; i < 2; i += 1) {
      const a = rand() * Math.PI * 2;
      addWalker(new Route([v(x + Math.cos(a) * 2.6, T + 0.06, z + Math.sin(a) * 2.6), v(x - Math.cos(a) * 2.6, T + 0.06, z - Math.sin(a) * 2.6)], false), { speed: 0.6 + rand() * 0.3, pause: 0.3, nightOwl: i === 0 });
    }
  }

  // Guards pacing the wall walk, through the night as well.
  const walkTop = wallTopPoints(ctx, 9, T + ctx.wallHeight + 0.35);
  const guards: Walker[] = [];
  for (let i = 0; i + 3 < walkTop.length; i += 7) {
    guards.push({ route: new Route(walkTop.slice(i, i + 4), false), speed: 0.75, offset: rand() * 40, scale: 1, nightOwl: true, pause: 0.2 });
  }

  // ---------------------------------------------------------------- people meshes
  const people = [...walkers, ...guards];
  const n = people.length;
  const clothMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75 });
  const torsoGeo = new THREE.CylinderGeometry(0.19, 0.3, 0.78, 8);
  const legGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.74, 5);
  legGeo.translate(0, -0.37, 0);
  const torsos = new THREE.InstancedMesh(torsoGeo, clothMat, n);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), skinMat, n);
  const turbans = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 10, 6), clothMat, n);
  const legs = new THREE.InstancedMesh(legGeo, clothMat, n * 2);
  const spears = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5), new THREE.MeshStandardMaterial({ color: '#4b3220', roughness: 0.8 }), guards.length || 1);
  // The night watch: a house shield on one arm, and a torch on the spear after dark.
  const shieldGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.07, 14);
  shieldGeo.rotateZ(Math.PI / 2);
  const shields = new THREE.InstancedMesh(shieldGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, metalness: 0.35 }), guards.length || 1);
  const torches = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb257' }), guards.length || 1);
  guards.forEach((_, i) => shields.setColorAt(i, new THREE.Color(HOUSES[i % HOUSES.length])));
  people.forEach((p, i) => {
    const guard = i >= walkers.length;
    const cloth = new THREE.Color(guard ? HOUSES[(i - walkers.length) % HOUSES.length] : CLOTHES[Math.floor(rand() * CLOTHES.length)]);
    torsos.setColorAt(i, cloth);
    heads.setColorAt(i, new THREE.Color(SKIN[Math.floor(rand() * SKIN.length)]));
    turbans.setColorAt(i, new THREE.Color(guard ? '#8d949c' : rand() < 0.5 ? TURBAN[Math.floor(rand() * TURBAN.length)] : '#1d1510'));
    const trousers = new THREE.Color(guard ? '#4a4d52' : rand() < 0.5 ? '#4b4136' : cloth.getHex());
    legs.setColorAt(i * 2, trousers);
    legs.setColorAt(i * 2 + 1, trousers);
  });
  for (const mesh of [torsos, heads, turbans, legs, spears, shields, torches]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  // ---------------------------------------------------------------- animals
  type Beast = { node: THREE.Group; legs: THREE.Object3D[]; route: Route; speed: number; offset: number; stride: number; pause: number };
  const beasts: Beast[] = [];
  const hide = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
  const part = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, parent: THREE.Object3D) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  /** A four-legged animal facing +z, legs pivoting at the hip. */
  const quadruped = (kind: 'cow' | 'camel' | 'dog' | 'horse', route: Route, speed: number, knight?: string) => {
    const node = new THREE.Group();
    const spec = {
      cow: { col: rand() < 0.5 ? '#ece4d4' : '#8a6a4a', leg: 0.8, body: [0.62, 0.65, 1.6], neck: 0, head: [0.4, 0.42, 0.5] },
      camel: { col: '#b98b55', leg: 1.5, body: [0.55, 0.62, 1.55], neck: 1.1, head: [0.26, 0.26, 0.5] },
      dog: { col: ['#9a7046', '#3a2c20', '#c8a878'][Math.floor(rand() * 3)], leg: 0.32, body: [0.24, 0.26, 0.62], neck: 0, head: [0.2, 0.2, 0.28] },
      horse: { col: '#5a3a22', leg: 1.05, body: [0.5, 0.6, 1.5], neck: 0.6, head: [0.24, 0.28, 0.6] },
    }[kind];
    const m = hide(spec.col);
    const [bw, bh, bd] = spec.body;
    const legsOut: THREE.Object3D[] = [];
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const hip = new THREE.Group();
      hip.position.set(lx * bw * 0.36, spec.leg, lz * bd * 0.36);
      part(m, 0, -spec.leg / 2, 0, bw * 0.24, spec.leg, bw * 0.24, hip);
      node.add(hip);
      legsOut.push(hip);
    }
    part(m, 0, spec.leg + bh / 2, 0, bw, bh, bd, node);
    if (kind === 'camel') part(m, 0, spec.leg + bh + 0.22, -0.05, bw * 0.9, 0.45, 0.55, node);
    const neckTop = spec.leg + bh * 0.8 + spec.neck;
    if (spec.neck) part(m, 0, spec.leg + bh * 0.5 + spec.neck / 2, bd / 2 + 0.05, 0.22, spec.neck, 0.24, node);
    const [hw, hh, hd] = spec.head;
    part(m, 0, neckTop + (spec.neck ? 0.05 : 0.1), bd / 2 + hd / 2 + (spec.neck ? 0.05 : -0.05), hw, hh, hd, node);
    if (kind === 'cow') part(hide('#3b2a1c'), 0, neckTop + 0.34, bd / 2 + 0.1, 0.5, 0.06, 0.06, node);
    if (kind === 'dog') part(m, 0, spec.leg + bh * 0.9, -bd / 2 - 0.12, 0.06, 0.06, 0.26, node).rotation.x = -0.7;
    if (kind === 'horse' && knight) {
      // A knight in steel with a lance flying his house's pennant, the horse in a matching caparison.
      part(hide(knight), 0, spec.leg + bh * 0.45, 0, bw * 1.12, bh * 0.7, bd * 0.96, node);
      const rider = new THREE.Group();
      rider.position.set(0, spec.leg + bh + 0.05, -0.05);
      const steel = new THREE.MeshStandardMaterial({ color: '#9aa2ab', roughness: 0.35, metalness: 0.8 });
      part(steel, 0, 0.38, 0, 0.44, 0.78, 0.34, rider);
      part(steel, 0, 0.95, 0, 0.32, 0.36, 0.34, rider);
      part(hide(knight), 0, 0.5, -0.2, 0.5, 0.7, 0.06, rider);
      const lance = part(hide('#5a4128'), 0.3, 1.35, 0.3, 0.06, 2.8, 0.06, rider);
      lance.rotation.x = 0.35;
      part(hide(knight), 0.3, 2.45, 0.78, 0.04, 0.32, 0.6, rider).rotation.x = 0.35;
      node.add(rider);
    } else if (kind === 'horse' || kind === 'camel') {
      // A rider in a saffron turban.
      const rider = new THREE.Group();
      rider.position.set(0, spec.leg + bh + (kind === 'camel' ? 0.45 : 0.05), -0.05);
      part(hide(kind === 'horse' ? '#5b4a3a' : '#4a5560'), 0, 0.38, 0, 0.42, 0.76, 0.32, rider);
      part(hide('#a06a45'), 0, 0.92, 0, 0.3, 0.3, 0.3, rider);
      part(hide('#3b2a1f'), 0, 1.1, 0, 0.36, 0.16, 0.36, rider);
      node.add(rider);
    }
    node.traverse(o => { o.castShadow = false; o.receiveShadow = true; });
    group.add(node);
    beasts.push({ node, legs: legsOut, route, speed, offset: rand() * route.length * 2, stride: kind === 'dog' ? 9 : kind === 'camel' ? 2.4 : 3.2, pause: kind === 'cow' ? 0.45 : 0.1 });
  };
  for (let i = 0; i < 3; i += 1) quadruped('cow', new Route([v(4 + i * 2, 0.2, 100 + i * 18), v(8 - i, 0.2, 128 + i * 16), v(5 + i, 0.2, 150 + i * 6)], false), 0.35);
  quadruped('horse', new Route(Array.from({ length: 10 }, (_, k) => v(-34 + Math.cos((k / 10) * Math.PI * 2) * 13.5, 0.05, 52 + Math.sin((k / 10) * Math.PI * 2) * 13.5)), true), 0.9);
  quadruped('horse', new Route([v(-58, 0.05, 66), v(-48, 0.05, 40), v(-62, 0.05, 30)], false), 0.8);
  quadruped('horse', new Route([v(4.5, 0.2, 170), v(4.5, 0.2, 86), v(4.5, 0.42, 82), v(0.5, T + 0.42, 30), v(0.5, T + 0.05, 18)], false), 2.6);
  // A patrol of knights riding the road between the city and the gate.
  HOUSES.slice(0, 3).forEach((house, i) => {
    const lane = 7.5 + (i % 2) * 1.2;
    quadruped('horse', new Route([v(lane, 0.2, 176 - i * 3), v(lane, 0.2, 86), v(lane - 0.6, 0.42, 82), v(2.4, T + 0.42, 30), v(2.4, T + 0.05, 20)], false), 2.2, house);
  });
  let dogs = 0;
  for (let i = 0; i < 400 && dogs < 7 * dense; i += 1) {
    const p = walkers[Math.floor(rand() * walkers.length)];
    if (!p || p.route.pts[0].y > 1) continue;
    quadruped('dog', p.route, 1.7 + rand() * 0.6);
    dogs += 1;
  }

  // ---------------------------------------------------------------- birds
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.18, 0, 0, -0.18, 1, 0, -0.3], 3));
  wing.computeVertexNormals();
  const birdMat = new THREE.MeshStandardMaterial({ color: '#3a2f28', roughness: 1, side: THREE.DoubleSide });
  type Bird = { cx: number; cy: number; cz: number; r: number; w: number; phase: number; size: number; flap: number; wobble: number };
  const birds: Bird[] = [];
  for (let i = 0; i < 12 * dense; i += 1) {
    // Black kites riding the thermals over the fort.
    birds.push({ cx: (rand() - 0.5) * 40, cy: T + 26 + rand() * 30, cz: (rand() - 0.5) * 40, r: 18 + rand() * 30, w: (0.12 + rand() * 0.1) * (rand() < 0.5 ? 1 : -1), phase: rand() * 6.3, size: 1.1 + rand() * 0.4, flap: 1.2, wobble: 3 });
  }
  for (let f = 0; f < 3; f += 1) {
    // Pigeon flocks wheeling over the city roofs.
    const cx = (rand() - 0.5) * 160;
    const cz = 70 + rand() * 80;
    const w = 0.45 * (rand() < 0.5 ? 1 : -1);
    for (let i = 0; i < 14 * dense; i += 1) {
      birds.push({ cx: cx + (rand() - 0.5) * 6, cy: 16 + rand() * 6, cz: cz + (rand() - 0.5) * 6, r: 12 + rand() * 4, w, phase: f * 2 + rand() * 0.6, size: 0.42, flap: 9, wobble: 1.5 });
    }
  }
  const wingsL = new THREE.InstancedMesh(wing, birdMat, birds.length || 1);
  const wingsR = new THREE.InstancedMesh(wing, birdMat, birds.length || 1);
  for (const mesh of [wingsL, wingsR]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  // ---------------------------------------------------------------- per-frame placement
  const tmp = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  let daylight = 1;
  // Share of the town out of doors at this hour (see lib/world/town-clock.mjs).
  // Each walker has a fixed place in the order people leave and come home, so
  // the streets thin out one by one rather than everyone vanishing at once.
  // The watch keeps its rounds all night, and a few night owls stay out.
  let activity = 1;
  const out = (i: number, p: Walker) => p.nightOwl ? activity > 0.02 || (i * 0.381) % 1 < 0.5 : (i * 0.618) % 1 < activity;

  function placePerson(i: number, p: Walker, t: number) {
    if (!out(i, p)) {
      for (const mesh of [torsos, heads, turbans]) mesh.setMatrixAt(i, hidden);
      legs.setMatrixAt(i * 2, hidden);
      legs.setMatrixAt(i * 2 + 1, hidden);
      return;
    }
    // Walk, with a short stop now and then (window shopping, a chat).
    const cycle = t + p.offset;
    const stopped = p.pause > 0 && Math.sin(cycle * 0.21 + p.offset) > 1 - p.pause * 2;
    const d = cycle * p.speed - (p.pause > 0 ? Math.max(0, Math.sin(cycle * 0.21 + p.offset) - (1 - p.pause * 2)) * 4 : 0);
    const heading = p.route.at(d, pos);
    const s = p.scale;
    const swing = stopped ? 0 : Math.sin(d * 3.4) * 0.5;
    const bob = stopped ? 0 : Math.abs(Math.cos(d * 3.4)) * 0.05;
    tmp.rotation.set(0, heading, 0);
    tmp.scale.set(s, s, s);
    tmp.position.set(pos.x, pos.y + (0.74 + 0.39 + bob) * s, pos.z);
    tmp.updateMatrix();
    torsos.setMatrixAt(i, tmp.matrix);
    tmp.position.y = pos.y + (1.68 + bob) * s;
    tmp.updateMatrix();
    heads.setMatrixAt(i, tmp.matrix);
    tmp.position.y = pos.y + (1.8 + bob) * s;
    if (i >= walkers.length) tmp.scale.set(s * 1.02, s * 0.95, s * 1.08);
    else tmp.scale.set(s * 1.12, s * 0.66, s * 1.12);
    tmp.updateMatrix();
    turbans.setMatrixAt(i, tmp.matrix);
    const side = new THREE.Vector3(Math.cos(heading) * 0.11 * s, 0, -Math.sin(heading) * 0.11 * s);
    for (const [k, sign] of [[0, 1], [1, -1]] as const) {
      tmp.position.set(pos.x + side.x * sign, pos.y + (0.76 + bob) * s, pos.z + side.z * sign);
      tmp.rotation.set(swing * sign, heading, 0, 'YXZ');
      tmp.scale.set(s, s, s);
      tmp.updateMatrix();
      legs.setMatrixAt(i * 2 + k, tmp.matrix);
    }
    if (i >= walkers.length) {
      tmp.position.set(pos.x + side.x * 3, pos.y + 1.2 * s, pos.z + side.z * 3);
      tmp.rotation.set(0, 0, 0);
      tmp.updateMatrix();
      spears.setMatrixAt(i - walkers.length, tmp.matrix);
      // A torch burns at the spear's head after dark.
      if (daylight < 0.45) {
        tmp.position.y = pos.y + 2.45 * s;
        tmp.scale.setScalar(s * (0.9 + Math.sin(t * 13 + i) * 0.12));
        tmp.updateMatrix();
        torches.setMatrixAt(i - walkers.length, tmp.matrix);
      } else torches.setMatrixAt(i - walkers.length, hidden);
      tmp.position.set(pos.x - side.x * 2.4, pos.y + 1.05 * s, pos.z - side.z * 2.4);
      tmp.rotation.set(0, heading, 0);
      tmp.scale.set(s, s, s);
      tmp.updateMatrix();
      shields.setMatrixAt(i - walkers.length, tmp.matrix);
    }
  }

  function update(t: number) {
    people.forEach((p, i) => placePerson(i, p, t));
    for (const mesh of [torsos, heads, turbans, legs, spears, shields, torches]) mesh.instanceMatrix.needsUpdate = true;

    for (const b of beasts) {
      const cycle = t + b.offset;
      const rest = b.pause > 0 ? Math.max(0, Math.sin(cycle * 0.13) - (1 - b.pause * 2)) : 0;
      const d = cycle * b.speed - rest * 6;
      const heading = b.route.at(d, pos);
      b.node.position.copy(pos);
      b.node.rotation.y = heading;
      const swing = rest > 0 ? 0 : Math.sin(d * b.stride) * 0.45;
      b.legs.forEach((leg, k) => { leg.rotation.x = k === 0 || k === 3 ? swing : -swing; });
    }

    const birdsOut = daylight > 0.15;
    birds.forEach((b, i) => {
      if (!birdsOut) {
        wingsL.setMatrixAt(i, hidden);
        wingsR.setMatrixAt(i, hidden);
        return;
      }
      const a = b.phase + t * b.w;
      const x = b.cx + Math.cos(a) * b.r;
      const z = b.cz + Math.sin(a) * b.r;
      const y = b.cy + Math.sin(t * 0.3 + b.phase) * b.wobble;
      const heading = Math.atan2(-Math.sin(a) * Math.sign(b.w), Math.cos(a) * Math.sign(b.w));
      // Kites mostly glide, flapping now and then; pigeons beat their wings.
      const beat = b.flap > 5 ? Math.sin(t * b.flap + b.phase) * 0.7 : Math.max(0, Math.sin(t * 0.5 + b.phase) - 0.6) * Math.sin(t * 7) * 1.6 + 0.12;
      const bank = -Math.sign(b.w) * 0.35;
      for (const [mesh, sign] of [[wingsL, -1], [wingsR, 1]] as const) {
        tmp.position.set(x, y, z);
        tmp.rotation.set(0, heading, 0, 'YXZ');
        tmp.rotateZ(bank);
        tmp.rotateZ(sign < 0 ? Math.PI - beat : beat);
        tmp.scale.set(b.size, b.size, b.size);
        tmp.updateMatrix();
        mesh.setMatrixAt(i, tmp.matrix);
      }
    });
    wingsL.instanceMatrix.needsUpdate = true;
    wingsR.instanceMatrix.needsUpdate = true;
  }

  update(0);
  ctx.world.add(group);
  return {
    group,
    update,
    setDaylight(day) {
      daylight = day;
    },
    setHour(hour) {
      activity = townActivity(hour);
    },
  };
}
