import * as THREE from 'three';
import { wallTopPoints, type Ctx } from './life';

/**
 * Now and then a dragon visits the fort. It flies in over the hills, lands on
 * the rampart beside the main gate, looks over the city for a while and
 * leaves again. Visits are rare (the first a couple of minutes after the page
 * opens, then every eight minutes or so) and the dragon is hidden the rest of
 * the time, so it costs nothing between visits.
 *
 * Like the townsfolk, every pose is a pure function of time.
 */

export type Dragon = {
  group: THREE.Group;
  /** Place the dragon for time t (seconds); hides it between visits. */
  update: (t: number) => void;
  /** Start a visit now, unless one is already under way. */
  summon: (t: number) => void;
  /** 0 = night, 1 = day: the eyes glow after dark. */
  setDaylight: (day: number) => void;
};

/** Dispatch this on window to call the dragon in now. */
export const DRAGON_EVENT = 'jiit-toppers:dragon';

/** Seconds spent in each part of a visit. */
const APPROACH = 12;
const LAND = 2.6;
const PERCH = 18;
const TAKEOFF = 2.4;
const DEPART = 12;
const VISIT = APPROACH + LAND + PERCH + TAKEOFF + DEPART;
/** How high the body rides above the wall top when standing. */
const LIFT = 2.6;

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export function buildDragon(ctx: Ctx): Dragon {
  const group = new THREE.Group();
  group.visible = false;

  // ---------------------------------------------------------------- where it lands
  // The rampart just to the left of the main gate (as seen from the city), facing out over the city.
  const walk = wallTopPoints(ctx, 2, ctx.top + ctx.wallHeight + 0.2);
  const want = new THREE.Vector3(-15, 0, 30);
  let best = 0;
  walk.forEach((p, i) => {
    if (Math.hypot(p.x - want.x, p.z - want.z) < Math.hypot(walk[best].x - want.x, walk[best].z - want.z)) best = i;
  });
  const perch = walk[best]?.clone() ?? new THREE.Vector3(17, ctx.top + ctx.wallHeight, 30);
  const a = walk[Math.max(0, best - 1)] ?? perch;
  const b = walk[Math.min(walk.length - 1, best + 1)] ?? perch;
  const along = new THREE.Vector3().subVectors(b, a).setY(0).normalize();
  const out = new THREE.Vector3(along.z, 0, -along.x);
  if (out.dot(new THREE.Vector3(perch.x, 0, perch.z)) < 0) out.negate();
  if (out.lengthSq() < 0.5) out.set(0, 0, 1);
  const perchYaw = Math.atan2(out.x, out.z);

  // Flight paths: in from the hills behind the fort, out over the city.
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const hover = perch.clone().add(v(0, 7, 0)).addScaledVector(out, 5);
  const inPath = new THREE.CatmullRomCurve3([
    v(-260, 130, -280),
    v(-120, 95, -150),
    v(10, 70, -90),
    v(70, 58, -10),
    perch.clone().add(v(0, 18, 0)).addScaledVector(out, 32).addScaledVector(along, 10),
    hover,
  ], false, 'centripetal');
  const outPath = new THREE.CatmullRomCurve3([
    hover,
    perch.clone().add(v(0, 16, 0)).addScaledVector(out, 34).addScaledVector(along, -12),
    v(-60, 70, 150),
    v(-190, 115, 230),
    v(-380, 170, 260),
  ], false, 'centripetal');

  // ---------------------------------------------------------------- the dragon
  const hide = new THREE.MeshStandardMaterial({ color: '#2b2724', roughness: 0.55, metalness: 0.25 });
  const belly = new THREE.MeshStandardMaterial({ color: '#6b5440', roughness: 0.7, metalness: 0.1 });
  const membrane = new THREE.MeshStandardMaterial({ color: '#5c1d1a', roughness: 0.8, side: THREE.DoubleSide, transparent: true, opacity: 0.94 });
  const horn = new THREE.MeshStandardMaterial({ color: '#d8cdb6', roughness: 0.5 });
  const eye = new THREE.MeshStandardMaterial({ color: '#1a0d05', emissive: '#ffab3d', emissiveIntensity: 0.4, roughness: 0.3 });
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  };
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  const cone = new THREE.ConeGeometry(1, 1, 10);
  const limb = new THREE.CylinderGeometry(1, 0.75, 1, 8);
  limb.translate(0, -0.5, 0);

  const body = new THREE.Group();
  body.scale.setScalar(1.7);
  group.add(body);
  // Torso, belly plates and a ridge of spines, facing +z.
  part(sphere, hide, body, 0, 0, 0, 1.05, 0.95, 2.4);
  part(sphere, belly, body, 0, -0.32, 0.2, 0.85, 0.7, 2.0);
  for (let i = 0; i < 6; i += 1) {
    const spike = part(cone, horn, body, 0, 0.9 - Math.abs(i - 2) * 0.05, 1.4 - i * 0.6, 0.12, 0.42, 0.18);
    spike.rotation.x = -0.4;
  }

  // Neck and head, on a joint that can lift and turn.
  const neck = new THREE.Group();
  neck.position.set(0, 0.35, 2.0);
  body.add(neck);
  const neckBone = part(new THREE.CylinderGeometry(0.42, 0.62, 2.2, 10), hide, neck, 0, 0.75, 0.8);
  neckBone.rotation.x = 0.95;
  const head = new THREE.Group();
  head.position.set(0, 1.5, 1.7);
  neck.add(head);
  part(sphere, hide, head, 0, 0, 0, 0.55, 0.48, 0.7);
  part(new THREE.BoxGeometry(1, 1, 1), hide, head, 0, -0.12, 0.75, 0.62, 0.38, 1.1);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.3, 0.3);
  head.add(jaw);
  part(new THREE.BoxGeometry(1, 1, 1), belly, jaw, 0, -0.06, 0.5, 0.5, 0.16, 1.0);
  for (const side of [-1, 1]) {
    const h = part(cone, horn, head, side * 0.32, 0.38, -0.35, 0.12, 0.9, 0.12);
    h.rotation.set(-1.05, 0, side * -0.35);
    part(sphere, eye, head, side * 0.36, 0.12, 0.42, 0.11, 0.09, 0.11);
  }

  // Fire for the roar: a flickering cone from the jaws and, on capable devices, a glow on the stone.
  const flameGeo = new THREE.ConeGeometry(1.0, 4.6, 16, 1, true);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, 2.3);
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ff5a14', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const flameCore = new THREE.MeshBasicMaterial({ color: '#ffc861', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const flame = new THREE.Group();
  flame.position.set(0, -0.2, 1.3);
  head.add(flame);
  part(flameGeo, flameMat, flame);
  part(flameGeo, flameCore, flame, 0, 0, 0, 0.45, 0.45, 0.8);
  flame.visible = false;
  const fireLight = ctx.lowPower ? null : new THREE.PointLight('#ff8a33', 0, 60, 1.6);
  if (fireLight) {
    fireLight.position.set(0, 0, 3);
    flame.add(fireLight);
  }

  // Tail: a chain of joints that sway one after another.
  const tail: THREE.Group[] = [];
  let joint: THREE.Object3D = body;
  for (let i = 0; i < 9; i += 1) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0.1 : 0, i === 0 ? -2.2 : -0.78);
    joint.add(seg);
    const r = 0.5 * (1 - i / 10);
    part(sphere, hide, seg, 0, 0, -0.4, r, r * 0.9, 0.55);
    tail.push(seg);
    joint = seg;
  }
  part(cone, horn, joint, 0, 0, -1.0, 0.32, 0.7, 0.08).rotation.x = -Math.PI / 2;

  // Four legs that tuck up in flight.
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[-0.75, 1.2], [0.75, 1.2], [-0.8, -1.2], [0.8, -1.2]]) {
    const hip = new THREE.Group();
    hip.position.set(x, -0.35, z);
    body.add(hip);
    part(limb, hide, hip, 0, 0, 0, 0.26, 1.25, 0.3);
    part(sphere, horn, hip, 0, -1.25, 0.18, 0.22, 0.1, 0.32);
    legs.push(hip);
  }

  // Wings: bones along the leading edge and a membrane fanned from the shoulder.
  const fan = [[0, 0, 0], [2.6, 0.45, -0.2], [5.9, 0.25, -1.1], [5.0, 0, -2.6], [3.5, 0, -3.1], [1.9, 0, -2.7], [0.4, 0, -1.8]];
  const memGeo = new THREE.BufferGeometry();
  const verts: number[] = [];
  for (let i = 1; i < fan.length - 1; i += 1) verts.push(...fan[0], ...fan[i], ...fan[i + 1]);
  memGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  memGeo.computeVertexNormals();
  const boneGeo = new THREE.CylinderGeometry(0.09, 0.13, 1, 6);
  boneGeo.rotateZ(Math.PI / 2);
  boneGeo.translate(0.5, 0, 0);
  const wings: THREE.Group[] = [];
  for (const side of [1, -1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.7, 0.55, 0.9);
    wing.scale.x = side;
    body.add(wing);
    part(memGeo, membrane, wing);
    for (const [from, to] of [[fan[0], fan[1]], [fan[1], fan[2]], [fan[1], fan[3]], [fan[1], fan[4]], [fan[1], fan[5]]]) {
      const dx = to[0] - from[0];
      const dz = to[2] - from[2];
      const len = Math.hypot(dx, to[1] - from[1], dz);
      const bone = part(boneGeo, hide, wing, from[0], from[1], from[2], len, 1, 1);
      bone.rotation.y = -Math.atan2(dz, dx);
    }
    wings.push(wing);
  }

  // ---------------------------------------------------------------- per-frame pose
  const pos = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const behind = new THREE.Vector3();
  let visitStart = Number.NEGATIVE_INFINITY;
  let nextVisit: number | null = null;
  let seed = 0.37;
  const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };

  /** Wings: lift is how far they rise (radians), fold how far they sweep back (0..1). */
  function setWings(lift: number, fold: number) {
    wings.forEach((wing, i) => {
      const side = i === 0 ? 1 : -1;
      wing.rotation.set(0, side * fold * 1.25, side * lift);
      wing.scale.set(side * (1 - fold * 0.45), 1, 1 - fold * 0.35);
    });
  }

  function poseOnPath(curve: THREE.CatmullRomCurve3, k: number) {
    curve.getPointAt(clamp01(k), pos);
    curve.getPointAt(clamp01(k + 0.01), ahead);
    curve.getPointAt(clamp01(k - 0.01), behind);
    const dir = ahead.clone().sub(behind);
    const yaw = Math.atan2(dir.x, dir.z);
    const pitch = -Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) * 0.8;
    // Bank into the turn: compare the heading just ahead with the heading just behind.
    const next = curve.getPointAt(clamp01(k + 0.03));
    const turn = Math.atan2(next.x - ahead.x, next.z - ahead.z) - yaw;
    const wrapped = Math.atan2(Math.sin(turn), Math.cos(turn));
    group.position.copy(pos);
    group.rotation.set(pitch, yaw, THREE.MathUtils.clamp(-wrapped * 6, -0.6, 0.6), 'YXZ');
  }

  function update(t: number) {
    if (nextVisit === null) nextVisit = t + 110 + rand() * 70;
    if (t >= nextVisit && t > visitStart + VISIT) {
      visitStart = t;
      nextVisit = t + VISIT + 420 + rand() * 240;
    }
    const u = t - visitStart;
    if (!(u >= 0 && u < VISIT)) {
      group.visible = false;
      return;
    }
    group.visible = true;

    const flap = (speed: number, size: number) => 0.2 + Math.sin(t * speed) * size;
    let tailSway = 0.08;
    let legTuck = 1;
    head.rotation.set(0, 0, 0);
    neck.rotation.set(0, 0, 0);
    jaw.rotation.x = 0;
    let fire = 0;

    if (u < APPROACH) {
      // Long glides between bursts of wingbeats, slowing as it nears the wall.
      const k = u / APPROACH;
      poseOnPath(inPath, 1 - (1 - k) ** 1.6);
      const beating = Math.sin(u * 0.55) > -0.2 || k > 0.8;
      setWings(beating ? flap(3.4, 0.75) : 0.08 + Math.sin(t * 1.3) * 0.05, 0);
      group.position.y -= beating ? Math.sin(t * 3.4) * 0.35 : 0;
    } else if (u < APPROACH + LAND) {
      // Back-winging down onto the rampart.
      const k = smooth((u - APPROACH) / LAND);
      group.position.lerpVectors(hover, perch, k);
      group.position.y += LIFT * k;
      group.rotation.set(-0.5 * (1 - k), perchYaw, 0, 'YXZ');
      setWings(flap(2.6, 0.95 * (1 - k * 0.7)) + k * 0.2, k * k * 0.4);
      legTuck = 1 - k;
    } else if (u < APPROACH + LAND + PERCH) {
      // On the wall: wings folded, looking over the city, one roar.
      const p = u - APPROACH - LAND;
      group.position.copy(perch);
      group.position.y += LIFT + Math.sin(t * 1.4) * 0.05;
      group.rotation.set(0, perchYaw, 0, 'YXZ');
      const settle = smooth(clamp01(p / 1.5));
      setWings(0.25 + 0.15 * (1 - settle), 0.4 + 0.6 * settle);
      head.rotation.y = Math.sin(p * 0.45) * 0.65;
      head.rotation.x = Math.sin(p * 0.3) * 0.12;
      const roar = smooth(clamp01((p - 7) / 0.8)) * (1 - smooth(clamp01((p - 9.6) / 0.8)));
      neck.rotation.x = -roar * 0.45;
      jaw.rotation.x = roar * 0.55;
      if (roar > 0) setWings(0.25 + roar * 0.9, 1 - roar * 0.85);
      fire = smooth(clamp01((p - 7.5) / 0.4)) * (1 - smooth(clamp01((p - 9.3) / 0.5)));
      tailSway = 0.14;
      legTuck = 0;
    } else if (u < APPROACH + LAND + PERCH + TAKEOFF) {
      // A crouch and a leap back into the air.
      const k = smooth((u - APPROACH - LAND - PERCH) / TAKEOFF);
      group.position.lerpVectors(perch, hover, k);
      group.position.y += LIFT * (1 - k) - Math.sin(k * Math.PI) * 0.6;
      group.rotation.set(-0.45 * k, perchYaw, 0, 'YXZ');
      setWings(flap(3.6, 0.95), (1 - k) * 0.5);
      legTuck = k;
    } else {
      const k = (u - APPROACH - LAND - PERCH - TAKEOFF) / DEPART;
      poseOnPath(outPath, k ** 1.4);
      setWings(flap(3.4, 0.8), 0);
      group.position.y -= Math.sin(t * 3.4) * 0.35;
    }

    flame.visible = fire > 0.01;
    if (flame.visible) {
      const flicker = 0.85 + Math.sin(t * 37) * 0.08 + Math.sin(t * 23) * 0.07;
      flame.scale.set(fire * flicker, fire * flicker, fire * (0.9 + flicker * 0.3));
      flameMat.opacity = 0.75 * fire;
      flameCore.opacity = 0.9 * fire;
    }
    if (fireLight) fireLight.intensity = fire * 90 * (0.9 + Math.sin(t * 31) * 0.1);

    tail.forEach((seg, i) => {
      seg.rotation.y = Math.sin(t * 1.7 - i * 0.55) * tailSway;
      seg.rotation.x = legTuck > 0.5 ? 0.03 : -0.02 * i * 0.5;
    });
    legs.forEach(leg => { leg.rotation.x = legTuck * -1.1; });
  }

  ctx.world.add(group);
  return {
    group,
    update,
    summon(t) {
      if (t > visitStart && t < visitStart + VISIT) return;
      visitStart = t;
      nextVisit = t + VISIT + 420 + rand() * 240;
    },
    setDaylight(day) {
      eye.emissiveIntensity = 0.4 + (1 - day) * 3.5;
    },
  };
}
