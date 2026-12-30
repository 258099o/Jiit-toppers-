import * as THREE from 'three';
import type { FestivalLook } from '@/lib/calendar/festivals.mjs';
import type { FestivalKit } from './life';

/**
 * The newer 3D festival looks for the fort: snow, bonfires, kites, petals,
 * lamps and balloons. Loaded only on a festival day or during a preview, and
 * built through the kit in life.ts, which owns adding, lighting and disposing.
 *
 * Things that only make sense moving (falling snow, kites, balloons, sparks)
 * are left out while the fort is a still picture: the 2D layer draws them then.
 */

const SQUARE = { x: -34, z: 52 };

/**
 * Snow, petals or confetti falling through a box that follows the camera, so
 * a couple of thousand points fill the view from every station. The graphics
 * chip does all the moving: one number changes per frame.
 */
function falling(kit: FestivalKit, options: { count: number; colours: string[]; size: number; fall: number; shape: 'flake' | 'petal' | 'paper' }) {
  const { count, colours, size, fall, shape } = options;
  const box = new THREE.Vector3(130, 84, 130);
  const position = new Float32Array(count * 3);
  const colour = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const palette = colours.map(c => new THREE.Color(c));
  for (let i = 0; i < count; i += 1) {
    position[i * 3] = kit.rand() * box.x;
    position[i * 3 + 1] = kit.rand() * box.y;
    position[i * 3 + 2] = kit.rand() * box.z;
    palette[Math.floor(kit.rand() * palette.length)].toArray(colour, i * 3);
    seed[i] = kit.rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colour, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uBox: { value: box }, uSize: { value: size }, uFall: { value: fall }, uDay: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: [
      'attribute vec3 aColor; attribute float aSeed;',
      'uniform float uTime; uniform vec3 uBox; uniform float uSize; uniform float uFall;',
      'varying vec3 vColor; varying float vAlpha; varying float vTurn;',
      'void main() {',
      '  vec3 p = position;',
      '  p.y -= uTime * uFall * (0.7 + aSeed * 0.6);',
      '  p.x += sin(uTime * 0.7 + aSeed * 40.0) * 1.6 + uTime * 0.6;',
      '  p.z += cos(uTime * 0.5 + aSeed * 60.0) * 1.2;',
      '  p = mod(p - cameraPosition, uBox) - uBox * 0.5 + cameraPosition;',
      '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
      '  float d = max(1.0, -mv.z);',
      '  gl_PointSize = clamp(uSize * 60.0 / d, 1.6, uSize * 4.0);',
      '  vAlpha = smoothstep(1.0, 6.0, d) * (1.0 - smoothstep(48.0, 65.0, d));',
      '  vColor = aColor;',
      '  vTurn = uTime * (0.8 + aSeed) + aSeed * 30.0;',
      '  gl_Position = projectionMatrix * mv;',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform float uDay; varying vec3 vColor; varying float vAlpha; varying float vTurn;',
      'void main() {',
      '  vec2 q = gl_PointCoord * 2.0 - 1.0;',
      shape === 'flake'
        ? '  float a = 1.0 - smoothstep(0.35, 1.0, length(q));'
        : [
          '  float c = cos(vTurn); float s = sin(vTurn);',
          '  q = mat2(c, -s, s, c) * q;',
          '  q.x /= 0.3 + 0.55 * abs(sin(vTurn * 1.7));',
          shape === 'petal'
            ? '  float a = 1.0 - smoothstep(0.78, 0.95, length(vec2(q.x * (1.25 + q.y * 0.5), q.y)));'
            : '  float a = step(abs(q.x), 0.8) * step(abs(q.y), 0.5);',
        ].join('\n'),
      '  a *= vAlpha;',
      '  if (a < 0.02) discard;',
      '  gl_FragColor = vec4(vColor * mix(0.94, 1.0, uDay), a);',
      '  #include <colorspace_fragment>',
      '}',
    ].join('\n'),
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  kit.group.add(points);
  kit.onFrame((t, day) => {
    mat.uniforms.uTime.value = t;
    mat.uniforms.uDay.value = day;
  });
}

/** White caps along the battlements and on the flat roofs. */
function snowCaps(kit: FestivalKit) {
  const mat = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.95 });
  const tmp = new THREE.Object3D();
  const put = (geo: THREE.BufferGeometry, spots: Array<[THREE.Vector3, THREE.Vector3, number]>) => {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, spots.length));
    spots.forEach(([at, scale, turn], i) => {
      tmp.position.copy(at);
      tmp.scale.copy(scale);
      tmp.rotation.set(0, turn, 0);
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
    });
    mesh.count = spots.length;
    mesh.instanceMatrix.needsUpdate = true;
    kit.group.add(mesh);
  };
  put(new THREE.SphereGeometry(1, 8, 5), kit.wallPoints(kit.lowPower ? 2.2 : 1.3).map(p => [
    new THREE.Vector3(p.x, p.y - 0.05, p.z),
    new THREE.Vector3(0.75 + kit.rand() * 0.5, 0.2 + kit.rand() * 0.14, 0.75 + kit.rand() * 0.4),
    kit.rand() * Math.PI,
  ]));
  put(new THREE.BoxGeometry(1, 1, 1), kit.flatRoofs.map(r => [
    new THREE.Vector3(r.x, r.h + 0.12, r.z), new THREE.Vector3(r.w * 0.94, 0.26, r.d * 0.94), r.rot,
  ]));
}

/** A fir tree with baubles and a star. */
function christmasTree(kit: FestivalKit, x: number, y: number, z: number, scale: number) {
  const tree = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: '#1f5a38', roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.6, 8), new THREE.MeshStandardMaterial({ color: '#4b3220', roughness: 0.9 }));
  trunk.position.y = 0.8;
  tree.add(trunk);
  const baubles: THREE.Vector3[] = [];
  [[3.1, 3.6, 2.6], [2.5, 3.2, 4.6], [1.8, 2.8, 6.5], [1.1, 2.2, 8.2]].forEach(([r, h, cy]) => {
    const tier = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), green);
    tier.position.y = cy;
    tree.add(tier);
    const n = Math.round(r * 6);
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const up = (i % 2) * 0.24 + 0.04;
      baubles.push(new THREE.Vector3(Math.cos(a) * r * (1 - up) * 1.02, cy - h / 2 + h * up, Math.sin(a) * r * (1 - up) * 1.02));
    }
  });
  tree.add(kit.beads(baubles, ['#ff4d4d', '#ffd24a', '#5bd1ff', '#fff3c4', '#ff8ad0'], 0.17));
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), kit.glow('#ffe27a'));
  star.position.y = 9.8;
  tree.add(star);
  tree.position.set(x, y, z);
  tree.scale.setScalar(scale);
  kit.group.add(tree);
  kit.onFrame(t => { star.rotation.y = t * 0.8; });
}

/** Leaning logs, a fire over them, and sparks while the fort is moving. */
function bonfires(kit: FestivalKit, spots: Array<[number, number, number, number]>) {
  const logGeo = new THREE.CylinderGeometry(0.2, 0.26, 3.6, 7);
  const logMat = new THREE.MeshStandardMaterial({ color: '#4d2f1a', roughness: 0.95 });
  const stoneGeo = new THREE.DodecahedronGeometry(0.42, 0);
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#77726a', roughness: 1 });
  for (const [x, y, z, s] of spots) {
    const pit = new THREE.Group();
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      const log = new THREE.Mesh(logGeo, logMat);
      log.position.set(Math.cos(a) * 0.85, 1.45, Math.sin(a) * 0.85);
      log.rotation.set(-Math.sin(a) * -0.52, 0, Math.cos(a) * 0.52);
      pit.add(log);
      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.set(Math.cos(a + 0.3) * 2.3, 0.2, Math.sin(a + 0.3) * 2.3);
      pit.add(stone);
    }
    pit.position.set(x, y, z);
    pit.scale.setScalar(s);
    kit.group.add(pit);
    kit.light('#ff8a35', x, y + 3.2 * s, z);
  }
  const flames = kit.lowPower ? 60 : 110;
  const sparks = kit.still ? 0 : 60;
  const each = flames + sparks;
  const total = spots.length * each;
  const base = new Float32Array(total * 3);
  const meta = new Float32Array(total * 4); // spread x, spread z, speed, seed
  const kind = new Float32Array(total * 2); // spark?, scale
  let n = 0;
  for (const [x, y, z, s] of spots) {
    for (let i = 0; i < each; i += 1) {
      const a = kit.rand() * Math.PI * 2;
      const r = Math.sqrt(kit.rand()) * 1.25 * s;
      base.set([x, y + 0.5 * s, z], n * 3);
      meta.set([Math.cos(a) * r, Math.sin(a) * r, i < flames ? 0.55 + kit.rand() * 0.5 : 0.14 + kit.rand() * 0.16, kit.rand()], n * 4);
      kind.set([i < flames ? 0 : 1, s], n * 2);
      n += 1;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(base, 3));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 2 }, uDay: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: [
      'attribute vec4 aMeta; attribute vec2 aKind;',
      'uniform float uTime; varying vec4 vColor;',
      'void main() {',
      '  float p = fract(uTime * aMeta.z + aMeta.w);',
      '  float spark = aKind.x; float s = aKind.y;',
      '  vec3 pos = position;',
      '  float wob = sin(uTime * 5.0 + aMeta.w * 50.0);',
      '  pos.xz += aMeta.xy * mix(1.0 - p * 0.85, 1.0 + p * 3.0, spark) + wob * vec2(0.22, 0.16) * (p + spark);',
      '  pos.y += p * s * mix(5.4 * (0.6 + aMeta.w * 0.6), 20.0, spark);',
      '  vec3 hot = vec3(1.0, 0.86, 0.42); vec3 mid = vec3(1.0, 0.46, 0.1); vec3 red = vec3(0.8, 0.13, 0.03);',
      '  vec3 c = p < 0.4 ? mix(hot, mid, p / 0.4) : mix(mid, red, (p - 0.4) / 0.6);',
      '  c = mix(c, vec3(1.0, 0.7, 0.25), spark);',
      '  vColor = vec4(c, smoothstep(0.0, 0.1, p) * (1.0 - p) * mix(0.8, 1.0, spark));',
      '  vec4 mv = modelViewMatrix * vec4(pos, 1.0);',
      '  float size = mix(2.5 * (1.0 - p * 0.6), 0.32, spark) * s;',
      '  gl_PointSize = clamp(size * 1150.0 / max(6.0, -mv.z), 1.6, 220.0);',
      '  gl_Position = projectionMatrix * mv;',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform float uDay; varying vec4 vColor;',
      'void main() {',
      '  float a = 1.0 - smoothstep(0.0, 1.0, length(gl_PointCoord * 2.0 - 1.0));',
      '  gl_FragColor = vec4(vColor.rgb * mix(1.35, 1.0, uDay), a * vColor.a);',
      '  #include <colorspace_fragment>',
      '}',
    ].join('\n'),
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  kit.group.add(points);
  kit.onFrame((t, day) => {
    mat.uniforms.uTime.value = t;
    mat.uniforms.uDay.value = day;
  });
}

/** Wall-mounted or bastion mashaal (flaming torches) on castle battlements, gatehouse & towers. */
function mashaals(kit: FestivalKit, spots: Array<[number, number, number]>) {
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.11, 2.3, 7);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#3b2618', roughness: 0.9, metalness: 0.25 });
  const bowlGeo = new THREE.CylinderGeometry(0.42, 0.18, 0.55, 8);
  const bowlMat = new THREE.MeshStandardMaterial({ color: '#6b421f', roughness: 0.65, metalness: 0.45 });
  const tmp = new THREE.Object3D();

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, spots.length);
  const bowls = new THREE.InstancedMesh(bowlGeo, bowlMat, spots.length);
  spots.forEach(([x, y, z], i) => {
    tmp.position.set(x, y + 1.15, z);
    tmp.rotation.set(0, 0, 0);
    tmp.scale.setScalar(1);
    tmp.updateMatrix();
    poles.setMatrixAt(i, tmp.matrix);

    tmp.position.set(x, y + 2.38, z);
    tmp.updateMatrix();
    bowls.setMatrixAt(i, tmp.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  bowls.instanceMatrix.needsUpdate = true;
  kit.group.add(poles, bowls);

  // Warm emissive halos at every mashaal cup so torches read crisply even from afar.
  const cupTips = spots.map(([x, y, z]) => new THREE.Vector3(x, y + 2.85, z));
  kit.group.add(kit.halos(cupTips, ['#ffcf56', '#ff8c2b', '#ffb347'], 3.2));

  // Animated crackling flame cones & rising sparks above each mashaal.
  const perTorch = kit.lowPower ? 18 : 34;
  const total = spots.length * perTorch;
  const base = new Float32Array(total * 3);
  const meta = new Float32Array(total * 4);
  const isSpark = new Float32Array(total);
  let n = 0;
  for (const [x, y, z] of spots) {
    for (let i = 0; i < perTorch; i += 1) {
      const a = kit.rand() * Math.PI * 2;
      const r = Math.sqrt(kit.rand()) * 0.36;
      base.set([x, y + 2.55, z], n * 3);
      meta.set([Math.cos(a) * r, Math.sin(a) * r, 0.9 + kit.rand() * 0.85, kit.rand()], n * 4);
      isSpark[n] = i >= perTorch * 0.72 && !kit.still ? 1 : 0;
      n += 1;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(base, 3));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));
  geo.setAttribute('aSpark', new THREE.BufferAttribute(isSpark, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 1.5 }, uDay: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: [
      'attribute vec4 aMeta; attribute float aSpark;',
      'uniform float uTime; varying vec4 vColor;',
      'void main() {',
      '  float p = fract(uTime * aMeta.z + aMeta.w);',
      '  vec3 pos = position;',
      '  float flutter = sin(uTime * 8.5 + aMeta.w * 42.0) * (0.14 + p * 0.25);',
      '  pos.xz += aMeta.xy * mix(1.0 - p * 0.75, 1.5 + p * 2.2, aSpark) + vec2(flutter, -flutter * 0.6);',
      '  pos.y += p * mix(2.2, 5.2, aSpark);',
      '  vec3 core = vec3(1.0, 0.9, 0.52); vec3 flame = vec3(1.0, 0.48, 0.1); vec3 tail = vec3(0.82, 0.16, 0.04);',
      '  vec3 c = p < 0.35 ? mix(core, flame, p / 0.35) : mix(flame, tail, (p - 0.35) / 0.65);',
      '  vColor = vec4(c, smoothstep(0.0, 0.12, p) * (1.0 - p) * mix(0.95, 0.85, aSpark));',
      '  vec4 mv = modelViewMatrix * vec4(pos, 1.0);',
      '  float sz = mix(1.25 * (1.0 - p * 0.55), 0.28, aSpark);',
      '  gl_PointSize = clamp(sz * 820.0 / max(8.0, -mv.z), 2.0, 68.0);',
      '  gl_Position = projectionMatrix * mv;',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform float uDay; varying vec4 vColor;',
      'void main() {',
      '  float d = length(gl_PointCoord * 2.0 - 1.0);',
      '  float a = 1.0 - smoothstep(0.0, 1.0, d);',
      '  gl_FragColor = vec4(vColor.rgb * mix(1.35, 0.95, uDay), a * vColor.a);',
      '  #include <colorspace_fragment>',
      '}',
    ].join('\n'),
  });
  const flamePoints = new THREE.Points(geo, mat);
  flamePoints.frustumCulled = false;
  flamePoints.renderOrder = 4;
  kit.group.add(flamePoints);
  kit.onFrame((t, day) => {
    mat.uniforms.uTime.value = t;
    mat.uniforms.uDay.value = day;
  });
}

const KITE_COLOURS = [['#e53957', '#ffd23f'], ['#1f8fe0', '#ffffff'], ['#ff8a1f', '#7a2fb8'], ['#16a374', '#ffe066'], ['#d63384', '#38c6d9']];
/** Cloth colours only, with no chakra: these are kites, not the national flag. */
const KITE_TRICOLOUR = [['#ff9933', '#ffffff', '#138808']];

/** Paper kites over the town, each on a string to a roof. */
function kites(kit: FestivalKit, count: number, palette: string[][]) {
  // Panels as flat triangles with their own colour, tail fin included.
  const shapes = palette.map(colours => {
    const p: number[] = [];
    const c: number[] = [];
    const face = (hex: string, ...pts: number[]) => {
      const col = new THREE.Color(hex);
      for (let i = 0; i < pts.length; i += 2) { p.push(pts[i], pts[i + 1], 0); c.push(col.r, col.g, col.b); }
    };
    if (colours.length === 3) {
      const [a, b, d] = colours;
      face(a, 0, 1, -0.62, 0.33, 0.62, 0.33);
      face(b, -0.62, 0.33, -0.93, 0, 0.93, 0, -0.62, 0.33, 0.93, 0, 0.62, 0.33);
      face(b, -0.93, 0, -0.62, -0.33, 0.62, -0.33, -0.93, 0, 0.62, -0.33, 0.93, 0);
      face(d, -0.62, -0.33, 0, -1, 0.62, -0.33, 0, -0.9, -0.25, -1.3, 0.25, -1.3);
    } else {
      const [a, b] = colours;
      face(a, 0, 1, -0.93, 0, 0, 0, 0, -1, 0.93, 0, 0, 0);
      face(b, 0, 1, 0, 0, 0.93, 0, 0, -1, 0, 0, -0.93, 0, 0, -0.9, -0.25, -1.3, 0.25, -1.3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return geo;
  });
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false });
  const lines = new Float32Array(count * 6);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(lines, 3));
  const stringMat = new THREE.LineBasicMaterial({ color: '#8c93a0', transparent: true, opacity: 0.45 });
  const strings = new THREE.LineSegments(lineGeo, stringMat);
  strings.frustumCulled = false;
  kit.group.add(strings);
  const flyers = Array.from({ length: count }, (_, i) => {
    const mesh = new THREE.Mesh(shapes[i % shapes.length], mat);
    kit.group.add(mesh);
    const x = -95 + ((i + 0.5) / count) * 190 + (kit.rand() - 0.5) * 14;
    const z = -44 + kit.rand() * 74;
    // Flown from the nearest terrace, so strings stay short and do not cross the whole view.
    const roof = kit.flatRoofs.reduce<(typeof kit.flatRoofs)[number] | null>((best, r) => (!best || Math.hypot(r.x - x, r.z - z) < Math.hypot(best.x - x, best.z - z) ? r : best), null);
    return {
      mesh,
      x,
      y: 27 + kit.rand() * 26,
      z,
      size: 2.2 + kit.rand() * 1.5,
      phase: kit.rand() * 20,
      pace: 0.3 + kit.rand() * 0.3,
      roof: roof ? [roof.x, roof.h + 1.4, roof.z] : [-34, 1, 52],
    };
  });
  const move = (t: number, day: number) => {
    mat.color.setScalar(0.5 + 0.5 * day);
    stringMat.opacity = 0.14 + 0.31 * day;
    flyers.forEach((f, i) => {
      const x = f.x + Math.sin(t * f.pace + f.phase) * 7;
      const y = f.y + Math.sin(t * f.pace * 1.7 + f.phase) * 3.2;
      f.mesh.position.set(x, y, f.z);
      f.mesh.rotation.set(-0.3, Math.sin(t * 0.4 + f.phase) * 0.35 - 0.2, Math.cos(t * f.pace + f.phase) * 0.4);
      f.mesh.scale.setScalar(f.size);
      lines.set([x, y, f.z, f.roof[0], f.roof[1], f.roof[2]], i * 6);
    });
    lineGeo.attributes.position.needsUpdate = true;
  };
  move(2, 1);
  kit.onFrame(move);
}

/** Balloons let go from the square and the courtyard. */
function balloons(kit: FestivalKit, count: number) {
  const geo = new THREE.SphereGeometry(1, 14, 10);
  geo.scale(1, 1.22, 1);
  // Unlit, so the colours still read after dark; the roundness is painted on, lighter at the top left.
  const normals = geo.attributes.normal;
  const shade = new Float32Array(normals.count * 3);
  for (let i = 0; i < normals.count; i += 1) {
    const lit = -0.45 * normals.getX(i) + 0.7 * normals.getY(i) + 0.55 * normals.getZ(i);
    shade.fill(0.78 + 0.3 * lit + 0.5 * Math.max(0, lit) ** 12, i * 3, i * 3 + 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  const skin = new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true });
  const mesh = new THREE.InstancedMesh(geo, skin, count);
  mesh.frustumCulled = false;
  const colours = ['#e5484d', '#f2a516', '#2f9e6d', '#2f7fe0', '#a24bd6', '#ec5fa0'].map(c => new THREE.Color(c));
  const seeds = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, colours[i % colours.length]);
    return { x: -80 + kit.rand() * 160, z: -40 + kit.rand() * 110, start: kit.rand(), pace: 0.02 + kit.rand() * 0.02, size: 0.9 + kit.rand() * 0.7, phase: kit.rand() * 9 };
  });
  const tmp = new THREE.Object3D();
  const move = (t: number, day: number) => {
    skin.color.setScalar(0.45 + 0.55 * day);
    seeds.forEach((s, i) => {
      const p = (s.start + t * s.pace) % 1;
      tmp.position.set(s.x + Math.sin(t * 0.5 + s.phase) * 2.4, 4 + p * 74, s.z);
      tmp.rotation.set(0, 0, Math.sin(t * 0.8 + s.phase) * 0.14);
      // Grows from nothing at the ground and slips away at the top.
      tmp.scale.setScalar(s.size * Math.min(1, p * 14, (1 - p) * 14));
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  move(2, 1);
  kit.group.add(mesh);
  kit.onFrame(move);
}

/** Pennants or garlands over the gate and around the town square. */
function dressTown(kit: FestivalKit, colours: string[]) {
  const T = kit.top;
  kit.bunting(new THREE.Vector3(-6.5, T + 9.5, 29), new THREE.Vector3(6.5, T + 9.5, 29), colours);
  for (let i = 0; i < 6; i += 1) {
    const at = (k: number) => new THREE.Vector3(SQUARE.x + Math.cos((k / 6) * Math.PI * 2) * 9, 3.8, SQUARE.z + Math.sin((k / 6) * Math.PI * 2) * 9);
    kit.bunting(at(i), at(i + 1), colours);
  }
}

const garland = (kit: FestivalKit) => kit.wallPoints(kit.lowPower ? 1.2 : 0.7).map((p, i) => new THREE.Vector3(p.x, p.y - 0.5 - Math.abs(Math.sin(i * 0.55)) * 0.7, p.z));

export function buildFestivalScene(look: FestivalLook, kit: FestivalKit) {
  const T = kit.top;
  const moving = !kit.still;
  const many = (n: number) => (kit.lowPower ? Math.round(n * 0.45) : n);
  switch (look) {
    case 'snow':
      snowCaps(kit);
      kit.group.add(kit.beads(kit.wallPoints(kit.lowPower ? 1.8 : 1.1), ['#ff5a5f', '#ffd24a', '#35c98a', '#7cc4ff'], 0.14));
      christmasTree(kit, 0, T, 15, 1);
      christmasTree(kit, SQUARE.x + 9, 0, SQUARE.z + 10, 1.15);
      if (moving) falling(kit, { count: many(8400), colours: ['#ffffff', '#eef4ff', '#dce8ff'], size: 4.5, fall: 2.2, shape: 'flake' });
      break;
    case 'newyear': {
      const nyPalette = ['#fff6d1', '#ffd166', '#ffb347', '#fffbe6', '#ff8fb1', '#7dd3fc'];
      snowCaps(kit);
      // Castle: flaming wall & tower mashaals (no string light garlands on the fort).
      const castleMashaals: Array<[number, number, number]> = [
        [-6.5, T + 13.8, 26], [6.5, T + 13.8, 26],
        [-30, T + 11.0, 20], [-42, T + 11.0, 4], [-40, T + 11.0, -20], [-26, T + 11.0, -36],
        [0, T + 15.2, -30], [24, T + 22.8, -16], [4, T + 18.8, -2],
        [34, T + 11.0, 18], [44, T + 11.0, 0], [40, T + 11.0, -22],
        ...kit.wallPoints(14).map((p): [number, number, number] => [p.x, p.y - 0.1, p.z]),
      ];
      mashaals(kit, castleMashaals);
      kit.light('#ff8c2b', -8, T + 12, 26);
      kit.light('#ff9436', 8, T + 12, 26);
      kit.light('#ff8426', -30, T + 11, 14);
      kit.light('#ff8426', 32, T + 11, 12);
      kit.light('#ff9436', 0, T + 16, -24);

      // Village: warm house roof eaves & square lanterns below.
      const townLights = [
        ...kit.villageLights(kit.lowPower ? 2 : 3),
        ...Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2;
          const b = ((i + 1) / 6) * Math.PI * 2;
          return kit.stringPoints(
            new THREE.Vector3(SQUARE.x + Math.cos(a) * 11, 5.8, SQUARE.z + Math.sin(a) * 11),
            new THREE.Vector3(SQUARE.x + Math.cos(b) * 11, 5.8, SQUARE.z + Math.sin(b) * 11),
            0.9,
            0.7,
          );
        }).flat(),
        ...kit.stringPoints(new THREE.Vector3(24, 6.2, 52), new THREE.Vector3(48, 6.2, 56), 1.2, 1.1),
        ...kit.stringPoints(new THREE.Vector3(-6, 6.5, 74), new THREE.Vector3(18, 6.5, 74), 1.2, 1.1),
        ...kit.stringPoints(new THREE.Vector3(-8, 6.5, 108), new THREE.Vector3(18, 6.5, 108), 1.2, 1.1),
      ];
      kit.group.add(kit.beads(townLights, nyPalette, 0.32));
      kit.group.add(kit.halos(townLights, nyPalette, 4.4));
      kit.light('#ffbe55', SQUARE.x, 5.2, SQUARE.z);
      kit.light('#ffd166', 36, 5.4, 54);
      kit.light('#ffb347', 6, 5.6, 86);

      if (moving) {
        falling(kit, { count: many(6800), colours: ['#ffffff', '#eef4ff', '#dce8ff'], size: 4.5, fall: 2.2, shape: 'flake' });
        kit.fireworks();
      }
      break;
    }
    case 'bonfire':
      bonfires(kit, [[-19, T, 28, 1.15], [19, T, 26.5, 1.15], [SQUARE.x + 11, 0, SQUARE.z + 9, 1.25]]);
      dressTown(kit, ['#d6452c', '#f2a516', '#f7e3b4']);
      break;
    case 'kites':
      if (moving) kites(kit, many(18), KITE_COLOURS);
      dressTown(kit, ['#e53957', '#ffd23f', '#1f8fe0', '#16a374']);
      break;
    case 'tricolour':
      if (moving) kites(kit, many(9), KITE_TRICOLOUR);
      break;
    case 'petals':
      kit.group.add(kit.beads(garland(kit), ['#ff9f1c', '#ffc928', '#f77f00'], 0.24));
      dressTown(kit, ['#ff9f1c', '#ffd23f', '#f77f00']);
      if (moving) falling(kit, { count: many(2600), colours: ['#ffc928', '#ff9f1c', '#ffe066', '#ff7a45'], size: 9, fall: 2.2, shape: 'petal' });
      break;
    case 'diyas':
      kit.group.add(kit.beads([...kit.wallPoints(kit.lowPower ? 2.4 : 1.5), ...kit.roofLamps(kit.lowPower ? 2 : 3)], ['#ffb347', '#ffa133', '#ffd56b'], 0.22));
      kit.light('#ffae55', 0, T + 4, 20);
      kit.light('#ffae55', SQUARE.x, 4, SQUARE.z);
      break;
    case 'gurpurab':
      // Marigolds on the walls, lamps on the roofs, saffron and navy over the square.
      kit.group.add(kit.beads(garland(kit), ['#ff9f1c', '#ffc928', '#f77f00'], 0.24));
      kit.group.add(kit.beads(kit.roofLamps(kit.lowPower ? 2 : 3), ['#ffb347', '#ffd56b'], 0.22));
      dressTown(kit, ['#ff8a00', '#1f3a7a', '#ffc21a']);
      kit.light('#ffae55', 0, T + 4, 20);
      kit.light('#ffae55', SQUARE.x, 4, SQUARE.z);
      if (moving) falling(kit, { count: many(1200), colours: ['#ffc928', '#ff9f1c', '#ffe066'], size: 9, fall: 1.9, shape: 'petal' });
      break;
    case 'confetti':
      dressTown(kit, ['#e5484d', '#f2a516', '#2f9e6d', '#2f7fe0', '#a24bd6']);
      if (moving) {
        balloons(kit, many(34));
        falling(kit, { count: many(2000), colours: ['#e5484d', '#f2a516', '#2f9e6d', '#2f7fe0', '#a24bd6', '#ec5fa0'], size: 6.5, fall: 3, shape: 'paper' });
      }
      break;
    default:
      break;
  }
}
