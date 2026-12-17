/**
 * The front frame's rear arms: from the steering-head casting back over the front cylinders and down to the
 * rear cylinder head, where each bolts on. The model's are lumpy blobs in mirror chrome; these are a clean
 * cast box section swept along the same line (tall in the middle, thin at the ends), in satin cast aluminium
 * with a fine casting grain, ending in a machined boss with a socket-head bolt and a washer.
 * Built in mm (the model's frame: x forward, y up, z to the right), shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';

/**
 * The left arm's centre line (front, inside the casting → rear, at the bolt), its height and thickness. It runs
 * just inside the side panel, seen through the panel's opening: the panel's edges above and below the opening
 * close in to 137…179 mm from the middle (the arm used to stand 13…23 mm further out, through both edges).
 */
const LINE: [number, number, number, number, number][] = [
  // x, y, z, height, thickness
  [1092, 729, -166, 30, 20],
  [1043, 741, -157, 50, 22],
  [990, 754, -137, 56, 22],
  [937, 756, -128, 62, 22],
  [884, 739, -128, 84, 22],
  [838, 719, -122, 72, 22],
  [790, 692, -114, 46, 22],
  [736, 665, -147, 44, 22], // over the boss, clear of the head's raised pad on the right (131 mm out)
];
/**
 * The bolt's axis: through the arm's boss and the footrest hanger's spacer sleeve (the model's, widened out to
 * 197.4 mm on the left and 202.4 mm on the right, where the washer seats).
 */
const BOLT = new THREE.Vector3(736, 665, -134);
const SLEEVE_END = { left: -197.4, right: -202.4 };

/**
 * The arm's section, half sizes a (across, along W, +a = the outer face) × b (up, along U): a box with small
 * bevels on its edges and, on the outer face, a shallow pocket between a lip top and bottom, as cast frames
 * have. Closed polygon, counter-clockwise, always the same number of points.
 */
function section(a: number, b: number): [number, number][] {
  const c = Math.min(3, a * 0.2);
  const lip = Math.min(9, b * 0.3);
  const d = 3 * THREE.MathUtils.clamp((2 * b - 30) / 20, 0, 1); // no pocket where the arm runs thin
  return [
    [a, b - c],
    [a - c, b],
    [-a + c, b],
    [-a, b - c],
    [-a, -b + c],
    [-a + c, -b],
    [a - c, -b],
    [a, -b + c],
    [a, -b + lip],
    [a - d, -b + lip + d],
    [a - d, b - lip - d],
    [a, b - lip],
  ];
}

/**
 * The arm: the section swept along the line. Every side of the section has its own vertices, so the edges
 * stay crisp across while the surfaces run smooth along the arm. Closed at both ends.
 */
function arm(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(LINE.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
  const sizeAt = (t: number): [number, number] => {
    const f = t * (LINE.length - 1);
    const i = Math.min(LINE.length - 2, Math.floor(f));
    const k = f - i;
    const s = k * k * (3 - 2 * k);
    return [LINE[i][3] + (LINE[i + 1][3] - LINE[i][3]) * s, LINE[i][4] + (LINE[i + 1][4] - LINE[i][4]) * s];
  };
  const N = 72;
  const M = section(10, 10).length;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const rings: THREE.Vector3[][] = [];
  const up = new THREE.Vector3(0, 1, 0);
  let len = 0;
  let prev = curve.getPointAt(0);
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = curve.getPointAt(t);
    len += p.distanceTo(prev);
    prev = p;
    const T = curve.getTangentAt(t);
    const U = up.clone().addScaledVector(T, -up.dot(T)).normalize();
    const W = new THREE.Vector3().crossVectors(T, U).normalize(); // points out of the bike on the left (−z)
    const [h, th] = sizeAt(t);
    const ring = section(th / 2, h / 2).map(([w, u]) => p.clone().addScaledVector(W, w).addScaledVector(U, u));
    rings.push(ring);
    // Two vertices per side of the section (its start and end), side after side.
    for (let j = 0; j < M; j++) {
      for (const q of [ring[j], ring[(j + 1) % M]]) {
        pos.push(q.x, q.y, q.z);
        uv.push(len / 60, (j + (q === ring[j] ? 0 : 1)) / M);
      }
    }
  }
  const stride = 2 * M;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * stride + 2 * j;
      const b = a + 1;
      const c = a + stride;
      const d = b + stride;
      idx.push(a, c, b, b, c, d);
    }
  }
  // End caps: their own vertices (flat), a fan round the section's centre.
  for (const [ri, flip] of [
    [0, false],
    [N, true],
  ] as [number, boolean][]) {
    const ring = rings[ri];
    const centre = ring.reduce((acc, q) => acc.add(q), new THREE.Vector3()).multiplyScalar(1 / M);
    const base = pos.length / 3;
    pos.push(centre.x, centre.y, centre.z);
    uv.push(0, 0);
    for (const q of ring) {
      pos.push(q.x, q.y, q.z);
      uv.push(0, 0);
    }
    for (let j = 0; j < M; j++) {
      const a = base + 1 + j;
      const b = base + 1 + ((j + 1) % M);
      if (flip) idx.push(base, a, b);
      else idx.push(base, b, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A cylinder along z, from z0 to z1 (mm). */
function along(r: number, z0: number, z1: number, at: THREE.Vector3, seg = 40): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, Math.abs(z1 - z0), seg)
    .rotateX(Math.PI / 2)
    .translate(at.x, at.y, (z0 + z1) / 2);
}

/** Mirror image across the bike's middle (z → −z), with the faces turned back outwards. */
function mirrored(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.clone().scale(1, 1, -1);
  const index = g.index;
  if (index) {
    const a = index.array as Uint16Array | Uint32Array;
    for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]];
    index.needsUpdate = true;
  }
  g.computeVertexNormals();
  return g;
}

/** Fine casting grain for the bump map (seeded, so every build looks the same). */
let grain: THREE.Texture | null = null;
function castGrain(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (!grain) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const img = g.createImageData(256, 256);
    let s = 17;
    for (let i = 0; i < img.data.length; i += 4) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const v = 128 + ((s / 4294967296) - 0.5) * 70;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // Soften to a sand-cast grain rather than pixel noise.
    g.filter = 'blur(1.2px)';
    g.drawImage(c, 0, 0);
    grain = new THREE.CanvasTexture(c);
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    grain.repeat.set(3, 2);
  }
  return grain;
}

export function frameArms(k: MaterialKit): THREE.Group {
  const ghost = k.steel() === k.steel() ? k.steel() : null;
  const cast =
    ghost ??
    new THREE.MeshPhysicalMaterial({
      name: 'frame_cast',
      color: '#8d939b',
      metalness: 1,
      roughness: 0.46,
      bumpMap: castGrain(),
      bumpScale: 0.35,
      clearcoat: 0.25,
      clearcoatRoughness: 0.5,
    });
  // The machined face of the boss: brighter, finer.
  const machined = ghost ?? new THREE.MeshPhysicalMaterial({ name: 'frame_machined', color: '#c3c8ce', metalness: 1, roughness: 0.22 });
  const bolt = ghost ?? k.darkSteel();
  const socket = ghost ?? new THREE.MeshStandardMaterial({ name: 'socket', color: '#050505', metalness: 0.4, roughness: 0.7 });

  const left: [THREE.BufferGeometry, THREE.Material][] = [];
  left.push([arm(), cast]);
  // The boss round the bolt (cast) with its machined outer face. It reaches in to the head: 133 mm out on the
  // right, where the head has a raised pad, 112 mm on the left, onto the rim round its face (it used to stop at
  // 116 on both: into the one, short of the other).
  const zOut = -150;
  left.push([along(23, zOut + 2, -133, BOLT), cast]);
  left.push([along(21, zOut, zOut + 2, BOLT), machined]);
  // Out past the spacer sleeve, on each side its own (the hangers are not symmetric): the washer, seated on the
  // sleeve's end, the cap screw and its hex socket.
  const end = (zEnd: number): [THREE.BufferGeometry, THREE.Material][] => [
    [along(17, zEnd - 2.4, zEnd - 0.1, BOLT), machined],
    [along(10.5, zEnd - 12.4, zEnd - 2.4, BOLT, 32), bolt],
    [along(5, zEnd - 12.7, zEnd - 8.6, BOLT, 6), socket],
  ];

  const g = new THREE.Group();
  g.name = 'frame-arms';
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material): void => {
    geo.userData.smooth = true;
    g.add(new THREE.Mesh(geo, mat));
  };
  for (const [geo, mat] of [...left, ...end(SLEEVE_END.right)]) add(mirrored(geo), mat);
  for (const [geo, mat] of [...left, ...end(SLEEVE_END.left), [along(23, -133.5, -112, BOLT), cast] as const]) add(geo, mat);
  g.scale.setScalar(S);
  return g;
}

/**
 * Takes the model's own arms (its 'heavy_mattle' frame faces above 600 mm) out of the merged frame geometry,
 * and the housing of the model's own swingarm pivot on the right (round the spindle, 93 to 125 mm out), left
 * there by itself: the front end of the swingarm (swingarm.ts) stands in the same place.
 */
export function dropModelArms(geo: THREE.BufferGeometry): void {
  const index = geo.index;
  if (!index) return;
  const p = geo.attributes.position;
  const keep: number[] = [];
  const a = index.array;
  const avg = (get: (i: number) => number, i: number): number => (get(a[i]) + get(a[i + 1]) + get(a[i + 2])) / 3 / S;
  for (let i = 0; i < a.length; i += 3) {
    const x = avg((v) => p.getX(v), i);
    const y = avg((v) => p.getY(v), i);
    const z = avg((v) => p.getZ(v), i);
    const pivot = x > 550 && x < 630 && y > 395 && y < 490 && z > 85 && z < 130;
    if (y < 600 && !pivot) keep.push(a[i], a[i + 1], a[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}
