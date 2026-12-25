/** Shapes the jet's engine is made of (mm, engine frame: +z forwards along the axis, +y up, +x to the left). */
import * as THREE from 'three';
import { merge, revolve } from '../../three/geom';

export type P = [number, number];
export type V3 = [number, number, number];
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Triangles from points and index triples, without shared normals (engine.ts smooths them). */
export function solid(points: V3[], faces: number[][]): THREE.BufferGeometry {
  const pos: number[] = [];
  for (const f of faces) for (const i of f) pos.push(...points[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** A ring turned from a closed outline of [radius, z] corners, in either order. */
export function turn(outline: P[], seg = 40): THREE.BufferGeometry {
  let area = 0;
  outline.forEach(([r, z], i) => {
    const [r2, z2] = outline[(i + 1) % outline.length];
    area += r * z2 - r2 * z;
  });
  const o = area > 0 ? outline : [...outline].reverse();
  return revolve([...o, o[0]], seg);
}
/** A plain ring. */
export const ring = (r0: number, r1: number, z0: number, z1: number, seg = 40): THREE.BufferGeometry =>
  turn([[r0, z0], [r1, z0], [r1, z1], [r0, z1]], seg);
/** A wall that follows the line `inner` ([radius, z] points) with the thickness `t` outwards. */
export const wall = (inner: P[], t: number, seg = 40): THREE.BufferGeometry => turn([...inner, ...inner.map(([r, z]): P => [r + t, z]).reverse()], seg);

/** A closed skin between loops of equally many points; the ends are closed too (`open`: neither, or only the last). */
export function loft(loops: V3[][], open: boolean | 'first' = false): THREE.BufferGeometry {
  const n = loops[0].length;
  const pts = loops.flat();
  const faces: number[][] = [];
  for (let k = 0; k + 1 < loops.length; k++)
    for (let i = 0; i < n; i++) {
      const [a, b] = [k * n + i, k * n + ((i + 1) % n)];
      faces.push([a, b, b + n], [a, b + n, a + n]);
    }
  const first: number[][] = [];
  const last = (loops.length - 1) * n;
  for (let i = 0; i < n >> 1; i++) {
    const j = n - 1 - i;
    if (i + 1 >= j) break;
    first.push([i + 1, i, j]);
    faces.push([last + i, last + i + 1, last + j]);
    if (i + 1 < j - 1) {
      first.push([i + 1, j, j - 1]);
      faces.push([last + i + 1, last + j - 1, last + j]);
    }
  }
  // The faces look outwards when the volume they enclose is positive.
  let volume = 0;
  for (const [a, b, c] of [...faces, ...first]) {
    const [p, q, r] = [pts[a], pts[b], pts[c]];
    volume += p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0]);
  }
  const sides = 2 * n * (loops.length - 1);
  const all = open === true ? faces.slice(0, sides) : open ? faces : [...faces, ...first];
  return solid(pts, volume > 0 ? all : all.map(([a, b, c]) => [a, c, b]));
}

/** `n` copies round the axis. */
export function around(g: THREE.BufferGeometry, n: number, phase = 0): THREE.BufferGeometry {
  const list = Array.from({ length: n }, (_, i) => g.clone().rotateZ(((i + phase) * 2 * Math.PI) / n));
  g.dispose();
  return merge(list);
}

export interface BladeRow {
  n: number;
  /** Leading and trailing edge along the axis. */
  z: P;
  /** Radii at the root and at the tip, each at the leading and the trailing edge. */
  root: P;
  tip: P;
  /** Slant of the blade against the axis (degrees) at the root and the tip; positive: to the right going rearwards. */
  lean: P;
  /** Bulge of its middle line and thickness, as parts of its length along the axis. */
  camber: number;
  thick: number;
  /** Fine: six corners in a section and three sections, else four and two. */
  fine?: boolean;
  /** Only the ends' sections of a fine blade: for short ones, which hardly twist. */
  plain?: boolean;
}
/** A row of blades or vanes: every one a closed, curved and twisted profile. */
export function blades(b: BladeRow): THREE.BufferGeometry {
  const len = b.z[0] - b.z[1];
  const along: P[] = b.fine ? [[0.28, 1], [0.66, 0.8]] : [[0.4, 1]];
  const loops = (b.fine && !b.plain ? [0, 0.5, 1] : [0, 1]).map((f): V3[] => {
    const slope = Math.tan((lerp(b.lean[0], b.lean[1], f) * Math.PI) / 180);
    const at = (s: number, side: number): V3 => {
      const r = lerp(lerp(b.root[0], b.root[1], s), lerp(b.tip[0], b.tip[1], s), f);
      const half = (side * b.thick * len * Math.hypot(1, slope) * lerp(1, 0.6, f)) / 2;
      const t = (s - 0.5) * len * slope + b.camber * len * 4 * s * (1 - s) + half;
      return [r * Math.sin(t / r), r * Math.cos(t / r), lerp(b.z[0], b.z[1], s)];
    };
    return [at(0, 0), ...along.map(([s, h]) => at(s, h)), at(1, 0), ...[...along].reverse().map(([s, h]) => at(s, -h))];
  });
  return around(loft(loops, true), b.n);
}

/** A streamlined strut from radius r0 to r1 at the top of the engine; `bore`: hollow, for a shaft. */
export function strut(r0: number, r1: number, z: number, long: number, wide: number, bore = 0): THREE.BufferGeometry {
  const oval = (a: number, b: number, r: number): V3[] =>
    Array.from({ length: 12 }, (_, i): V3 => [b * Math.sin((i * Math.PI) / 6), r, z + a * Math.cos((i * Math.PI) / 6)]);
  if (!bore) return loft([oval(long / 2, wide / 2, r0), oval(long / 2, wide / 2, r1)]);
  const [o0, o1, i0, i1] = [oval(long / 2, wide / 2, r0), oval(long / 2, wide / 2, r1), oval(bore, bore, r0), oval(bore, bore, r1)];
  const pts = [...o0, ...o1, ...i0, ...i1];
  const faces: number[][] = [];
  for (let i = 0; i < 12; i++) {
    const j = (i + 1) % 12;
    faces.push([i, j, 12 + j], [i, 12 + j, 12 + i], [24 + i, 36 + j, 24 + j], [24 + i, 36 + i, 36 + j]);
    faces.push([12 + i, 12 + j, 36 + j], [12 + i, 36 + j, 36 + i], [i, 24 + j, j], [i, 24 + i, 24 + j]);
  }
  return solid(pts, faces);
}

/** A ring r0…r1, z0…z1 with a round hole through its top (radius `bore`, at zh), for a shaft that crosses it. */
export function holedRing(r0: number, r1: number, z0: number, z1: number, zh: number, bore: number, seg = 32): THREE.BufferGeometry {
  const pts: V3[] = [];
  const faces: number[][] = [];
  const M = 12;
  const at = (r: number, a: number, z: number): number => pts.push([r * Math.sin(a), r * Math.cos(a), z]) - 1;
  const step = (2 * Math.PI) / seg;
  // The hole's rims, on the inner and the outer face.
  const rim = [r0, r1].map((r) => Array.from({ length: M }, (_, i) => at(r, (bore * Math.sin(((i + 0.5) * 2 * Math.PI) / M)) / r, zh + bore * Math.cos(((i + 0.5) * 2 * Math.PI) / M))));
  const corner = Array.from({ length: seg }, (_, i) => [r0, r1].map((r) => [z0, z1].map((z) => at(r, (i - 0.5) * step, z))));
  for (let i = 0; i < seg; i++) {
    const [a, b] = [corner[i], corner[(i + 1) % seg]];
    faces.push([a[0][0], a[1][0], b[1][0]], [a[0][0], b[1][0], b[0][0]], [a[0][1], b[1][1], a[1][1]], [a[0][1], b[0][1], b[1][1]]);
    [0, 1].forEach((k) => {
      const f: number[][] = [];
      if (i) f.push([a[k][0], a[k][1], b[k][1]], [a[k][0], b[k][1], b[k][0]]);
      else {
        // The panel with the hole: from each corner to a quarter of the rim. (Rim: from +z towards +angle.)
        const c = [b[k][1], b[k][0], a[k][0], a[k][1]];
        for (let q = 0; q < 4; q++) {
          for (let j = 0; j < 3; j++) f.push([c[q], rim[k][(q * 3 + j + 11) % M], rim[k][(q * 3 + j) % M]]);
          f.push([c[q], rim[k][(q * 3 + 2) % M], c[(q + 1) % 4]]);
        }
      }
      faces.push(...f.map(([x, y, z]) => (k ? [x, y, z] : [x, z, y])));
    });
  }
  for (let i = 0; i < M; i++) {
    const j = (i + 1) % M;
    faces.push([rim[0][i], rim[1][j], rim[1][i]], [rim[0][i], rim[0][j], rim[1][j]]);
  }
  return solid(pts, faces);
}

/**
 * A gear with `z` straight-flanked teeth, tooth 0 in the direction +x. Its big end has the pitch radius r at z = 0 and
 * it runs to z = width; there everything is `taper` times as big (a bevel gear; 1: a spur gear). `slim`: how much
 * thinner the teeth are on each side, in tooth pitches (straight flanks need more play than real ones). `depth`: the
 * root below the pitch circle, in modules; the bigger wheel of a bevel pair needs more, as its teeth stand upright here.
 */
export function gear(z: number, r: number, width: number, bore: number, taper = 1, slim = 0, depth = 1.25): THREE.BufferGeometry {
  const m = (2 * r) / z;
  const pts: V3[] = [];
  const faces: number[][] = [];
  const pitch = (2 * Math.PI) / z;
  for (let i = 0; i < z; i++) {
    for (const [zz, k] of [[0, 1], [width, taper]]) {
      for (const [d, rr] of [[slim - 0.33, r - depth * m], [slim - 0.11, r + m], [0.11 - slim, r + m], [0.33 - slim, r - depth * m]]) pts.push([k * rr * Math.cos((i + d) * pitch), k * rr * Math.sin((i + d) * pitch), zz]);
      pts.push([bore * Math.cos(i * pitch), bore * Math.sin(i * pitch), zz]);
    }
    const [a, b] = [10 * i, 10 * ((i + 1) % z)];
    for (const [p, q] of [[a, a + 1], [a + 1, a + 2], [a + 2, a + 3], [a + 3, b]]) faces.push([p, q, q + 5], [p, q + 5, p + 5]);
    faces.push([a + 4, b + 9, b + 4], [a + 4, a + 9, b + 9]);
    for (const [p, q, s] of [[a, a + 1, a + 4], [a + 1, a + 2, a + 4], [a + 2, a + 3, a + 4], [a + 3, b, b + 4], [a + 3, b + 4, a + 4]]) faces.push([p, s, q], [p + 5, q + 5, s + 5]);
  }
  return solid(pts, faces);
}

/** A round bar along the axis. */
export const bar = (r: number, z0: number, z1: number, x = 0, y = 0, seg = 20): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
/** A round bar between two points. */
export function rod(a: V3, b: V3, r: number, seg = 8): THREE.BufferGeometry {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const d = q.clone().sub(p);
  return new THREE.CylinderGeometry(r, r, d.length(), seg)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()))
    .translate(...p.add(q).multiplyScalar(0.5).toArray());
}
/** A pipe through the given points. */
export const pipe = (points: V3[], r: number, steps: number, seg = 7): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, r, seg);

/** A plate of the outline `shape` (x, y) with round holes [x, y, radius], from z0 to z1. */
export function plate(shape: THREE.Shape, holes: [number, number, number][], z0: number, z1: number): THREE.BufferGeometry {
  for (const [x, y, r] of holes) shape.holes.push(new THREE.Path().absarc(x, y, r, 0, 2 * Math.PI, true));
  return new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, z0);
}
