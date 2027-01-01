/**
 * The brakes (mm, the car's frame, right side; the left one is mirrored): carbon discs on titanium bells, calipers with
 * their pistons and pads, the hoses that follow the wheel, the pedal with its two master cylinders, the lines and the
 * powered valve of the rear circuit. Sizes within the published limits of the class are ours, see docs/formula-car.md.
 */
import * as THREE from 'three';
import type { PartBuildContext } from '../../core/types';
import { creased, revolve, weld } from '../../three/geom';
import { look } from './glb';
import { AXLES, R_TYRE, S, type Axle, type Side } from './params';
import { FLIP, box, group, mesh, plate, rod, v, type Geo, type P3 } from './suspensionParts';
import type { Corner } from './suspension';

const DEG = Math.PI / 180;

/** One brake. Angles (°) from straight ahead towards the top; radii from the axle. */
export interface Brake {
  /** Outer diameter and thickness of the disc, its middle from the car's middle plane. */
  D: number;
  t: number;
  z: number;
  /** Inner radius of the disc, where the bell drives it. */
  bore: number;
  /** Middle of the caliper, half its length, its inner and outer radius. */
  at: number;
  half: number;
  r: [number, number];
  /** Pistons on each side: diameter, radius they press at, their angles from the middle. */
  piston: number;
  rp: number;
  pistons: number[];
  /** Pad: half its length (°), inner and outer radius, thickness. */
  pad: { half: number; r: [number, number]; t: number };
  /** The two bolts in the upright: angle from the middle, radius. */
  lug: { a: number; r: number };
  /** Outer face of the ears of the upright that carry the caliper. */
  face: number;
}
export const BRAKES: Record<Axle, Brake> = {
  front: { D: 335, t: 32, z: 690, bore: 100, at: 195, half: 28, r: [112, 184], piston: 36, rp: 140, pistons: [-18, 0, 18], pad: { half: 25, r: [115, 166], t: 17 }, lug: { a: 37, r: 108 }, face: 637 },
  rear: { D: 275, t: 32, z: 626, bore: 78, at: 205, half: 27, r: [88, 154], piston: 36, rp: 113, pistons: [-12, 12], pad: { half: 23.5, r: [90, 136], t: 17 }, lug: { a: 39, r: 88 }, face: 557 },
};
/** Play between each pad and the disc, and between pad and caliper. */
export const GAP = 1;
const SEAT = 1.5;
/** Wall of the caliper beside the pistons, and the caps over their bores. */
const WALL = 23;
const CAP = 8;

const at = (axle: Axle, deg: number, r: number): [number, number] => [AXLES[axle].x + r * Math.cos(deg * DEG), R_TYRE + r * Math.sin(deg * DEG)];
/** Places of the caliper's bolts in the upright [x, y]. */
export const lugs = (axle: Axle): [number, number][] => [-1, 1].map((s) => at(axle, BRAKES[axle].at + s * BRAKES[axle].lug.a, BRAKES[axle].lug.r));

/** A piece of a ring round the axle, seen from the side, with rounded corners; round holes [x, y, r]. */
function sector(axle: Axle, [r0, r1]: [number, number], a0: number, a1: number, z0: number, z1: number, o: { bevel?: number; holes?: [number, number, number][] } = {}): Geo {
  const n = Math.max(3, Math.round((a1 - a0) / 5));
  const arc = (r: number, from: number, to: number): THREE.Vector2[] => Array.from({ length: n + 1 }, (_, i) => new THREE.Vector2(...at(axle, from + ((to - from) * i) / n, r)));
  const shape = new THREE.Shape([...arc(r1, a0, a1), ...arc(r0, a1, a0)]);
  for (const [x, y, r] of o.holes ?? []) shape.holes.push(new THREE.Path().absarc(x, y, r, 0, 2 * Math.PI, true) as THREE.Path);
  const b = o.bevel ?? 0;
  return new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, z0 + b);
}
const cylinder = (x: number, y: number, r: number, z0: number, z1: number, seg = 24): Geo => new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);

/* -------------------------------------------------------------------- disc */

const DARK = [0.012, 0.012, 0.013];
const PALE = [0.04, 0.041, 0.043];
const RUBBED = [0.068, 0.07, 0.074];
/** Rows and number of the cooling holes in the rim of the disc; radius and depth of what is drawn of each. */
const HOLES = { rows: 3, n: 60, r: 3.6, deep: 9 };
const BOBBINS = 10;

/** The disc in the frame of its wheel, z outwards, 0 in its middle: two rubbed faces, a rim full of cooling holes, slots for the bell. */
function disc(b: Brake): Geo {
  const pos: number[] = [];
  const color: number[] = [];
  const tri = (c: number[], ...p: number[][]): void => p.forEach((q) => (pos.push(...q), color.push(...c)));
  const R = b.D / 2;
  const h = b.t / 2;
  const c = 1.5;
  const polar = (a: number, r: number, z: number): number[] => [r * Math.cos(a), r * Math.sin(a), z];
  // The rim, unrolled: cells of a staggered pattern, each with a hexagonal hole that narrows to a point.
  const cell = (2 * Math.PI) / HOLES.n;
  const row = (2 * (h - c)) / HOLES.rows;
  for (let k = 0; k < HOLES.rows; k++)
    for (let i = 0; i < HOLES.n; i++) {
      const mid = (i + (k % 2) / 2) * cell;
      const zm = -h + c + (k + 0.5) * row;
      const corner = ([u, w]: number[]): number[] => polar(mid + (u * cell) / 2, R, zm + (w * row) / 2);
      const hex = Array.from({ length: 6 }, (_, j) => polar(mid + (HOLES.r * Math.cos((j * Math.PI) / 3)) / R, R, zm + HOLES.r * Math.sin((j * Math.PI) / 3)));
      const end = polar(mid, R - HOLES.deep, zm);
      const [p, q, r, s] = [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(corner);
      // hex: 0 ahead, 1 and 2 above, 3 behind, 4 and 5 below.
      for (const t of [[p, q, hex[0]], [q, hex[1], hex[0]], [q, r, hex[1]], [r, hex[2], hex[1]], [r, hex[3], hex[2]], [r, s, hex[3]], [s, hex[4], hex[3]], [s, p, hex[4]], [p, hex[5], hex[4]], [p, hex[0], hex[5]]]) tri(PALE, ...t);
      hex.forEach((e, j) => tri(DARK, e, hex[(j + 1) % 6], end));
    }
  const n = HOLES.n;
  // Chamfers and faces; the inner edge has a round slot for every bobbin of the bell.
  const inner = (a: number): number => {
    const d = Math.abs(((a / (2 * Math.PI)) * BOBBINS) % 1);
    const off = ((d > 0.5 ? 1 - d : d) * 2 * Math.PI) / BOBBINS;
    const x = b.bore + 3;
    const s = SLOT ** 2 - (x * Math.sin(off)) ** 2;
    return s > 0 && off < 0.2 ? Math.max(b.bore, x * Math.cos(off) + Math.sqrt(s)) : b.bore;
  };
  const m = 100;
  for (const s of [1, -1]) {
    const quad = (col: number[], a0: number, a1: number, [r0, z0]: number[], [r1, z1]: number[], r00 = r0): void => {
      const [p, q, r, t] = [polar(a0, r0, z0), polar(a0, r1, z1), polar(a1, r1, z1), polar(a1, r00, z0)];
      if (s > 0) (tri(col, p, q, r), tri(col, p, r, t));
      else (tri(col, p, r, q), tri(col, p, t, r));
    };
    for (let i = 0; i < n; i++) quad(PALE, i * cell, (i + 1) * cell, [R - c, s * h], [R, s * (h - c)]);
    for (let i = 0; i < m; i++) {
      const [a0, a1] = [(i * 2 * Math.PI) / m, ((i + 1) * 2 * Math.PI) / m];
      quad(RUBBED, a0, a1, [b.pad.r[0] - 1, s * h], [R - c, s * h]);
      quad(PALE, a0, a1, [inner(a0), s * h], [b.pad.r[0] - 1, s * h], inner(a1));
      if (s > 0) {
        const [p, q, r, t] = [polar(a0, inner(a0), -h), polar(a1, inner(a1), -h), polar(a1, inner(a1), h), polar(a0, inner(a0), h)];
        tri(PALE, p, r, q);
        tri(PALE, p, t, r);
      }
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  return g;
}
const SLOT = 6.2;
/** The bell: a sleeve on the splines of the hub, a web with holes, and the bobbins that drive the disc and let it grow with the heat. */
function bell(b: Brake): Geo[] {
  // The web in ten equal pieces, each round one hole: a single outline with ten holes gives long slivers that show as lines.
  const [mid, r] = [(b.bore + 40) / 2, Math.min(9, (b.bore - 40) / 2 - 6)];
  const step = (2 * Math.PI) / BOBBINS;
  const arc = (q: number, n: number): THREE.Vector2[] => Array.from({ length: n + 1 }, (_, i) => new THREE.Vector2(q * Math.cos(step * (i / n - 0.5)), q * Math.sin(step * (i / n - 0.5))));
  const piece = new THREE.Shape([...arc(b.bore - 1.5, 5), ...arc(38.5, 3).reverse()]);
  piece.holes.push(new THREE.Path(Array.from({ length: 14 }, (_, i) => new THREE.Vector2(mid + r * Math.cos((-i * Math.PI) / 7), r * Math.sin((-i * Math.PI) / 7)))));
  const face = new THREE.ShapeGeometry(piece).toNonIndexed();
  const web = Array.from({ length: BOBBINS }, (_, i) => {
    const hole = new THREE.CylinderGeometry(r, r, 6, 14, 1, true).rotateX(Math.PI / 2).scale(-1, 1, 1).translate(mid, 0, 0);
    return [face.clone().translate(0, 0, 3), face.clone().rotateX(Math.PI).translate(0, 0, -3), hole].map((g) => g.rotateZ((i + 0.5) * step));
  }).flat();
  return [
    revolve([[34.3, -24], [39, -24], [41, -22], [41, 12], [39, 14], [34.3, 14], [34.3, -24]], 28),
    ...web,
    new THREE.CylinderGeometry(b.bore - 1.5, b.bore - 1.5, 6, 50, 1, true).rotateX(Math.PI / 2),
    ...Array.from({ length: BOBBINS }, (_, i) => cylinder(b.bore + 3, 0, 5.5, -18.5, 18.5, 8).rotateZ((i * 2 * Math.PI) / BOBBINS)),
  ];
}
const made = new Map<Axle, Geo>();
/** Disc and bell of a wheel, in the frame of its body, whose axis points to the left. */
export function brakeDisc(axle: Axle, side: Side, ctx: PartBuildContext): THREE.Group {
  const b = BRAKES[axle];
  let g = made.get(axle);
  if (!g) {
    g = weld(creased(disc(b), 30).scale(S, S, S));
    Object.assign(g.userData, { smooth: true, keep: true });
    made.set(axle, g);
  }
  const ring = new THREE.Mesh(g, look(ctx, 'disc'));
  ring.name = 'disc:disc';
  const facing = group(ring, mesh(ctx, `bell ${axle}`, 'titanium', () => bell(b)));
  facing.position.z = (side === 'R' ? -1 : 1) * (b.z - AXLES[axle].z) * S;
  if (side === 'R') facing.rotation.y = Math.PI;
  return group(facing);
}

/* ----------------------------------------------------------------- caliper */

/** The four planes from the disc outwards on one side (`s`: −1 towards the car): disc, back of the pad, face of the caliper, its end. */
const planes = (b: Brake, s: number): number[] => [b.t / 2, b.t / 2 + GAP + b.pad.t, b.t / 2 + GAP + b.pad.t + SEAT, b.t / 2 + GAP + b.pad.t + SEAT + WALL].map((d) => b.z + s * d);
const span = (a: number, b: number): [number, number] => (a < b ? [a, b] : [b, a]);

export function caliper(axle: Axle, side: Side, ctx: PartBuildContext): THREE.Group {
  const b = BRAKES[axle];
  const [r0, r1] = b.r;
  const [a0, a1] = [b.at - b.half, b.at + b.half];
  const bores = b.pistons.map((a) => at(axle, b.at + a, b.rp));
  const body = (): Geo[] => {
    const out: Geo[] = [];
    for (const s of [-1, 1]) {
      const [face, , seat, end] = planes(b, s);
      out.push(sector(axle, b.r, a0, a1, ...span(seat, end), { bevel: 2.5, holes: bores.map(([x, y]) => [x, y, b.piston / 2 + 0.3]) }));
      // Caps over the bores, and the stops that take the push of the pads.
      for (const [x, y] of bores) out.push(revolve([[0, 0], [0, CAP - 3], [b.piston / 2 - 7, CAP - 3], [b.piston / 2 - 6, CAP], [b.piston / 2 + 2, CAP], [b.piston / 2 + 3, 0], [0, 0]].map(([r, z]): [number, number] => [r, z]), 18).applyMatrix4(new THREE.Matrix4().makeRotationX(s > 0 ? 0 : Math.PI).setPosition(x, y, end - s * 0.2)));
      for (const [p, q] of [[a0, b.at - b.pad.half - 0.6], [b.at + b.pad.half + 0.6, a1]]) out.push(sector(axle, [b.pad.r[0] + 4, r1], p, q, ...span(face + s * 2.5, seat + s * 3)));
    }
    // The bridge over the disc: bars at the ends and between the pistons, so that heat and dust get out.
    const [lo, hi] = [planes(b, -1)[2] - 8, planes(b, 1)[2] + 8];
    const over = b.D / 2 + 3;
    const gaps = b.pistons.slice(1).map((a, i) => b.at + (a + b.pistons[i]) / 2);
    for (const [p, q] of [[a0, a0 + 5], ...gaps.map((g) => [g - 2.6, g + 2.6]), [a1 - 5, a1]]) out.push(sector(axle, [over, r1], p, q, lo, hi, { bevel: 1.5 }));
    // Two lugs on the upright.
    for (const s of [-1, 1]) {
      const [x, y] = at(axle, b.at + s * b.lug.a, b.lug.r);
      const [u, w] = at(axle, b.at + s * (b.half - 5), r0 + 17);
      out.push(plate([[x, y, 12], [u, w, 15]], [[x, y, 5.6]], b.face + 0.3, b.face + 14));
    }
    return out;
  };
  const fittings = (): Geo[] => {
    const out: Geo[] = [];
    for (const [x, y] of lugs(axle)) out.push(cylinder(x, y, 5, b.face - 24, b.face + 14, 8), cylinder(x, y, 9, b.face + 14, b.face + 15.5, 12), cylinder(x, y, 7.6, b.face + 15.5, b.face + 21, 6));
    // The union of the hose, the bleed screws at the upper end, and the pipe that takes the fluid across the disc.
    const inlet = INLET[axle];
    out.push(rod(v(inlet.foot), v(inlet.foot).addScaledVector(inlet.dir, 9), 6.2, 6), rod(v(inlet.foot), v(inlet.foot).addScaledVector(inlet.dir, 15), 4.6, 8));
    const dir = inlet.dir;
    const up = (z: number): THREE.Vector3 => new THREE.Vector3(...at(axle, a0, r1 - 14), z);
    for (const s of [-1, 1]) {
      const p = up((planes(b, s)[2] + planes(b, s)[3]) / 2);
      out.push(rod(p.clone().addScaledVector(dir, -3), p.clone().addScaledVector(dir, 5), 4.4, 6), rod(p, p.clone().addScaledVector(dir, 13), 2.4, 6));
    }
    const low = (z: number, d: number, r: number): THREE.Vector3 => new THREE.Vector3(...at(axle, a1 + d, r), z);
    const [z0, z1] = [(planes(b, -1)[2] + planes(b, -1)[3]) / 2 - 3, (planes(b, 1)[2] + planes(b, 1)[3]) / 2 + 3];
    const r = b.D / 2 + 7;
    out.push(tube([low(z0, -1, r), low(z0 + 1, 3, r + 2), low(z0 + 14, 4.4, r + 3), low((z0 + z1) / 2, 4.4, r + 3.5), low(z1 - 14, 4.4, r + 3), low(z1 - 1, 3, r + 2), low(z1, -1, r)], 2.4, 5, 14));
    for (const z of [z0, z1]) out.push(rod(low(z, -0.6, r), low(z, 1.6, r + 0.8), 4.4, 6));
    return out;
  };
  const piston = (s: number) => (): Geo[] => bores.map(([x, y]) => {
    const back = planes(b, s)[1];
    const [r, z] = [b.piston / 2, back + s * 0.1];
    // A cup, open towards the pad: it touches it with a narrow ring and passes on little heat.
    return revolve([[r - 4, 0], [r, 0], [r, 20], [0, 20], [0, 16], [r - 4, 16], [r - 4, 0]], 14).applyMatrix4(new THREE.Matrix4().makeRotationX(s > 0 ? 0 : Math.PI).setPosition(x, y, z));
  });
  const g = group(mesh(ctx, `caliper ${axle}`, 'nickel', () => [...body(), ...fittings()], side));
  for (const [name, s] of [['in', -1], ['out', 1]] as const) {
    const p = group(mesh(ctx, `piston ${axle} ${name}`, 'titanium', piston(s), side));
    p.name = name;
    g.add(p);
  }
  return g;
}

export function pads(axle: Axle, side: Side, ctx: PartBuildContext): THREE.Group {
  const b = BRAKES[axle];
  const g = new THREE.Group();
  for (const [name, s] of [['in', -1], ['out', 1]] as const) {
    const [face, back] = planes(b, s);
    const p = group(mesh(ctx, `pad ${axle} ${name}`, 'pad', () => [sector(axle, b.pad.r, b.at - b.pad.half, b.at + b.pad.half, ...span(face + s * GAP, back), { bevel: 1 })], side));
    p.name = name;
    g.add(p);
  }
  return g;
}

/* ------------------------------------------------------------------- hoses */

/** A tube along a smooth line through these places. */
export function tube(places: (THREE.Vector3 | P3)[], r: number, seg = 8, step = 9): Geo {
  const pts = places.map((p) => (Array.isArray(p) ? v(p) : p));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const n = Math.max(6, Math.round(curve.getLength() / step));
  return new THREE.TubeGeometry(curve, n, r, seg, false);
}
/** A bent metal pipe: straight runs with round bends of radius `bend` between these places. */
function pipe(places: P3[], r = R_LINE, bend = 16, seg = 6): Geo {
  const p = places.map((q) => v(q));
  const way = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b] = [p[i - 1].clone().sub(p[i]), p[i + 1].clone().sub(p[i])];
    const cut = Math.min(bend, a.length() * 0.48, b.length() * 0.48);
    const [q0, q2] = [p[i].clone().addScaledVector(a.normalize(), cut), p[i].clone().addScaledVector(b.normalize(), cut)];
    const n = Math.max(1, Math.round((Math.PI - a.angleTo(b)) / 0.5));
    way.push(...new THREE.QuadraticBezierCurve3(q0, p[i], q2).getPoints(n));
  }
  way.push(p[p.length - 1]);
  const pos: number[] = [];
  const index: number[] = [];
  const dir = (i: number): THREE.Vector3 => way[Math.min(i + 1, way.length - 1)].clone().sub(way[Math.max(i - 1, 0)]).normalize();
  let side = new THREE.Vector3(0.31, 0.87, 0.41);
  way.forEach((c, i) => {
    const d = dir(i);
    side = side.clone().addScaledVector(d, -side.dot(d)).normalize(); // carried along, so that the pipe does not twist
    const up = d.clone().cross(side);
    for (let k = 0; k < seg; k++) {
      const a = (2 * Math.PI * k) / seg;
      pos.push(...c.clone().addScaledVector(side, r * Math.cos(a)).addScaledVector(up, r * Math.sin(a)).toArray());
      const [here, next] = [i * seg + k, i * seg + ((k + 1) % seg)];
      if (i < way.length - 1) index.push(here, next, here + seg, next, next + seg, here + seg);
    }
  });
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** Where the hose is screwed into the caliper: on its upper end, on the side towards the car. */
const INLET = Object.fromEntries(
  (['front', 'rear'] as Axle[]).map((axle) => {
    const b = BRAKES[axle];
    const a = b.at - b.half;
    const z = (planes(b, -1)[2] + planes(b, -1)[3]) / 2;
    return [axle, { foot: [...at(axle, a + 0.8, (b.r[0] + b.r[1]) / 2 - 4), z] as P3, dir: new THREE.Vector3(Math.sin(a * DEG), -Math.cos(a * DEG), 0) }];
  }),
) as Record<Axle, { foot: P3; dir: THREE.Vector3 }>;
/** Where the hose leaves the upper wishbone: a place on its skin and the way out of it. */
const OUT: Record<Axle, [P3, P3]> = { front: [[1400.3, 459.8, 561.3], [-2.3, 20.2, 4.7]], rear: [[-1889.7, 463.5, 469.9], [0, 1, 0]] };
const outAt = (axle: Axle, d: number): P3 => v(OUT[axle][0]).addScaledVector(v(OUT[axle][1]).normalize(), d).toArray();
/** Places the hose passes; the third one lies in the inner wall of the drum. */
const HOSE: Record<Axle, P3[]> = {
  front: [outAt('front', 9), [1392, 475, 579], [1378, 462, 598.5], [1352, 440, 626]],
  rear: [outAt('rear', 9), [-1908, 484, 483], [-1934, 474, 501.5], [-1956, 430, 545]],
};
const R_HOSE = 4;
/** The holes for the hoses in the drums [x, y, r]. */
export const hoseHole = (axle: Axle): [number, number, number] => [HOSE[axle][2][0], HOSE[axle][2][1], R_HOSE + 5.5];
export function brakeHose(axle: Axle, side: Side, ctx: PartBuildContext): THREE.Group {
  const { foot, dir } = INLET[axle];
  const end = v(foot).addScaledVector(dir, 16);
  return group(
    mesh(ctx, `hose ${axle}`, 'braid', () => [tube([...HOSE[axle], end.clone().addScaledVector(dir, 16), end], R_HOSE, 8, 9)], side),
    mesh(ctx, `hoseend ${axle}`, 'anodised', () => [rod(v(outAt(axle, 0.4)), v(outAt(axle, 9)), 5.4, 12), rod(v(foot).addScaledVector(dir, 15.3), v(foot).addScaledVector(dir, 27), 5.6, 6), rod(v(foot).addScaledVector(dir, 27), v(foot).addScaledVector(dir, 33), 5, 12)], side),
  );
}
/** The corners of each hose as it was built. */
const straight = new WeakMap<THREE.Mesh, Float32Array>();
/** Bends the hose between the wishbone it comes out of and the upright: what lies between the two moves with both. */
export function poseHose(o: THREE.Object3D | undefined, axle: Axle, side: Side, c: Corner): void {
  const [from, to] = [HOSE[axle][0][2] + 7, HOSE[axle][2][2] - 3];
  const [arm, up] = [c.upper, c.upright].map((m) => (side === 'L' ? FLIP.clone().multiply(m).multiply(FLIP) : m));
  const [p, a, b] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  o?.traverse((q) => {
    const m = q as THREE.Mesh;
    if (!m.isMesh) return;
    let rest = straight.get(m);
    if (!rest) {
      // The shape is shared by every copy of the part: this one bends a copy of its own.
      const at = m.geometry.getAttribute('position');
      rest = new Float32Array(3 * at.count);
      for (let i = 0; i < at.count; i++) p.fromBufferAttribute(at, i).toArray(rest, 3 * i);
      m.geometry = m.geometry.clone();
      m.geometry.setAttribute('position', new THREE.BufferAttribute(rest.slice(), 3));
      straight.set(m, rest);
    }
    const at = m.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      p.fromArray(rest, 3 * i).divideScalar(S);
      const k = THREE.MathUtils.smoothstep(Math.abs(p.z), from, to);
      a.copy(p).applyMatrix4(arm);
      b.copy(p).applyMatrix4(up);
      a.lerp(b, k).multiplyScalar(S);
      at.setXYZ(i, a.x, a.y, a.z);
    }
    at.needsUpdate = true;
    m.geometry.computeBoundingSphere();
    m.geometry.boundingBox = null;
  });
}

/* --------------------------------------------------- pedal and cylinders */

/** Pedal: its pivot, where the balance bar pushes, the middle of the pad; the two cylinders (z) and their bore. */
export const PEDAL = { x: 1232, y: 380, push: 42, pad: 190, z: -75, bore: 22, half: 21, stroke: 5 };
/** How many times the pedal multiplies the push of the foot. */
export const RATIO = PEDAL.pad / PEDAL.push;
const [FRONT_Z, REAR_Z] = [PEDAL.z + PEDAL.half, PEDAL.z - PEDAL.half];
const ROD_Y = PEDAL.y + PEDAL.push;
const CYL = { x0: 1282, x1: 1392 };
export const MASTER_X = (CYL.x0 + CYL.x1) / 2;
/** Underside of the base plate, and its four feet [x, z, floor of the cell under it]. */
const BASE = 361;
const FEET: P3[] = [[1224, -112, 356.4], [1224, -38, 349.6], [1386, -112, 357], [1386, -38, 359.6]];
export function brakePedal(ctx: PartBuildContext): THREE.Group {
  const { x, y, push, pad, z } = PEDAL;
  const lever = (): Geo[] => [
    plate([[x, y, 13], [x + 1, y + push, 12]], [[x, y, 7.2], [x + 1, y + push, 9]], z - 8, z + 8),
    plate([[x, y + push + 10, 7], [x - 12, y + pad - 34, 6]], [], z - 6, z + 6),
  ];
  const face = (): Geo[] => [
    box(x - 21, x - 15, y + pad - 46, y + pad + 26, z - 30, z + 30),
    // Edges that keep the foot from slipping off.
    ...[-1, 1].map((s) => box(x - 32, x - 15, y + pad - 46, y + pad + 26, z + s * 31 - 1.5, z + s * 31 + 1.5)),
    ...Array.from({ length: 5 }, (_, i) => box(x - 23, x - 20, y + pad - 36 + i * 13, y + pad - 32 + i * 13, z - 26, z + 26)),
  ];
  // The balance bar: a shaft through the ball in the pedal; where the ball sits between the ends sets how the push is shared.
  const bar = (): Geo[] => [new THREE.SphereGeometry(8.6, 16, 10).translate(x + 1, y + push, z), cylinder(x + 1, y + push, 4.5, REAR_Z - 9, FRONT_Z + 9, 14), ...[REAR_Z, FRONT_Z].map((q) => cylinder(x + 1, y + push, 8, q - 6, q + 6, 16))];
  const turn = group(mesh(ctx, 'lever', 'alloy', () => [...lever(), ...bar()]), mesh(ctx, 'face', 'carbon', face));
  turn.name = 'turn';
  const push2 = group(mesh(ctx, 'pushrods', 'metal', () => [REAR_Z, FRONT_Z].map((q) => rod(v([x + 9, ROD_Y, q]), v([CYL.x0 + 12, ROD_Y, q]), 3.6, 12))));
  push2.name = 'push';
  return group(turn, push2);
}
export function masterCylinders(ctx: PartBuildContext): THREE.Group {
  const { x, y, z } = PEDAL;
  const along = (g: Geo): Geo => g.rotateY(Math.PI / 2); // z of the profile → x of the car
  const stand = (): Geo[] => {
    return [
      box(x - 18, CYL.x1 + 4, BASE, BASE + 5, z - 44, z + 44),
      ...FEET.map(([a, q, h]) => cylinder(0, 0, 6, h - BASE, 1, 12).rotateX(-Math.PI / 2).translate(a, BASE, q)),
      ...[-1, 1].map((s) => plate([[x, y, 11], [x - 12, BASE + 6, 4], [x + 14, BASE + 6, 4]], [[x, y, 6.2]], z + s * 14 - 3.5, z + s * 14 + 3.5)),
      ...[CYL.x0 + 8, CYL.x1 - 14].map((p) => box(p - 5, p + 5, BASE + 4, ROD_Y - 10, z - 34, z + 34)),
    ];
  };
  const bodies = (): Geo[] => [REAR_Z, FRONT_Z].flatMap((q) => [
    along(revolve([[5, CYL.x0], [15, CYL.x0], [15, CYL.x0 + 14], [14, CYL.x0 + 16], [14, CYL.x1 - 6], [10, CYL.x1], [0, CYL.x1], [0, CYL.x1 - 6], [11, CYL.x1 - 8], [11, CYL.x0 + 4], [5, CYL.x0 + 4], [5, CYL.x0]], 28)).translate(0, ROD_Y, q),
    cylinder(0, 0, 6, 0, 10, 16).rotateX(-Math.PI / 2).translate(CYL.x0 + 34, ROD_Y + 12, q),
  ]);
  const metal = (): Geo[] => [
    cylinder(x, y, 6, z - 22, z + 22, 16),
    ...[z - 22, z + 22].map((q) => cylinder(x, y, 9, q - 3, q + 3, 6)),
    ...[REAR_Z, FRONT_Z].map((q) => rod(v([CYL.x1 - 2, ROD_Y, q]), v([CYL.x1 + 9, ROD_Y, q]), 6, 6)),
  ];
  // A small tank for each circuit on the wall of the cell, and the hose down to its cylinder.
  const tanks = (): Geo[] => TANKS.flatMap(([a, h]) => [cylinder(0, 0, 15, 0, 42, 24).rotateX(-Math.PI / 2).translate(a, h, TANK_Z), cylinder(0, 0, 5, -8, 1, 12).rotateX(-Math.PI / 2).translate(a, h, TANK_Z)]);
  const caps = (): Geo[] => TANKS.map(([a, h]) => cylinder(0, 0, 16.5, 42, 51, 12).rotateX(-Math.PI / 2).translate(a, h, TANK_Z));
  const holder = (): Geo[] => [box(TANKS[0][0] - 20, TANKS[1][0] + 20, TANKS[0][1] + 12, TANKS[0][1] + 28, TANK_Z - 20, TANK_Z - 14.4)];
  const feeds = (): Geo[] => TANKS.map(([a, h], i) => {
    const q = [REAR_Z, FRONT_Z][i];
    return tube([[a, h - 5, TANK_Z], [a, h - 34, TANK_Z + 2], [(a + CYL.x0 + 34) / 2, ROD_Y + 52, (TANK_Z + q) / 2], [CYL.x0 + 34, ROD_Y + 36, q], [CYL.x0 + 34, ROD_Y + 20, q]], 4.6, 9);
  });
  return group(mesh(ctx, 'stand', 'alloy', () => [...stand(), ...holder(), ...metal()]), mesh(ctx, 'cylinders', 'nickel', bodies), mesh(ctx, 'tanks', 'tank', tanks), mesh(ctx, 'caps', 'anodised', caps), mesh(ctx, 'feeds', 'rubber', feeds));
}
const TANK_Z = -138;
const TANKS: [number, number][] = [[1238, 522], [1276, 522]];

/* ------------------------------------------------------ lines and valve */

const R_LINE = 3;
/** The powered valve of the rear circuit, on the left wall of the gearbox. */
export const VALVE = { x: -1398, y: 322, z: -168 };
/** Where the pipes end (right side), at the hinges of the upper wishbones, which hardly move: a place on the skin, the end of the pipe before it. */
const TO_ARM: Record<Axle, [P3, P3]> = { front: [[1542, 557, 151], [1538, 543, 144]], rear: [[-1406.8, 498.2, 227.6], [-1405, 506, 232]] };
const mirror = ([x, y, z]: P3, s: number): P3 => [x, y, s * z];
const nutAt = (a: P3, b: P3, d = 11): Geo => rod(v(a), v(a).add(v(b).sub(v(a)).setLength(d)), 5.6, 6);
/** The union in the hinge of a wishbone. */
const armUnion = (axle: Axle, s: number): Geo => {
  const [skin, end] = TO_ARM[axle].map((p) => v(mirror(p, s)));
  return rod(skin.clone().lerp(end, 1.6 / skin.distanceTo(end)), end, 4.2, 10);
};
export function brakeLines(ctx: PartBuildContext): THREE.Group {
  const out: P3 = [CYL.x1 + 9.5, ROD_Y, FRONT_Z];
  const back: P3 = [CYL.x1 + 9.5, ROD_Y, REAR_Z];
  const tee: P3 = [1464, 391, 0];
  const lines = (): Geo[] => [
    pipe([out, [CYL.x1 + 28, ROD_Y, FRONT_Z], [1446, 394, -26], [tee[0], tee[1], -11]]),
    ...[-1, 1].map((s) => pipe([[tee[0], tee[1], s * 11], ...FRONT_WAY.map((p) => mirror(p, s)), mirror(TO_ARM.front[1], s)])),
    pipe([back, [CYL.x1 + 28, ROD_Y, REAR_Z], ...COCKPIT, through(INNER, 9)], R_LINE, 22),
    pipe([through(INNER, -5), ...UNDER, through(BOTTOM, 9)], R_LINE, 22),
    pipe([through(BOTTOM, -5), ...BEHIND], R_LINE, 22),
  ];
  const ends = (): Geo[] => [
    box(tee[0] - 8, tee[0] + 8, tee[1] - 8, tee[1] + 8, -12, 12),
    nutAt(out, [CYL.x1 + 28, ROD_Y, FRONT_Z]),
    nutAt(back, [CYL.x1 + 28, ROD_Y, REAR_Z]),
    ...[-1, 1].map((s) => rod(v([tee[0], tee[1], s * 11]), v([tee[0], tee[1], s * 20]), 5.4, 6)),
    ...[-1, 1].map((s) => armUnion('front', s)),
    ...[INNER, BOTTOM].flatMap((w) => [[0.5, 11], [-0.5, -7]].map(([a, b]) => rod(v(through(w, a)), v(through(w, b)), 6, 6))),
  ];
  return group(mesh(ctx, 'lines', 'metal', lines), mesh(ctx, 'unions', 'anodised', ends));
}
/** From the middle of the front bulkhead up to the right wishbone. */
const FRONT_WAY: P3[] = [[1465, 391, 26], [1472, 422, 32], [1472, 446, 40], [1504, 478, 72], [1504, 526, 96], [1520, 542, 112], [1536, 542, 128]];
/** Two walls the line of the rear circuit passes, with a union on each side: a place on the wall and the way up from it. */
const INNER: [P3, P3] = [[1019.5, 352.4, -135.3], [-0.04, 0.97, 0.23]];
const BOTTOM: [P3, P3] = [[614.1, 95.9, -172.6], [0.16, 0.98, -0.13]];
const through = ([p, up]: [P3, P3], d: number): P3 => v(p).addScaledVector(v(up).normalize(), d).toArray();
/** Its three runs: in the cockpit, under its inner floor, and behind the survival cell past tank bay and engine to the valve. */
const COCKPIT: P3[] = [[CYL.x1 + 28, 393, -122], [1290, 390, -122], [1050, 390, -121], [1020, 384, -127.5]];
const UNDER: P3[] = [[1016, 326, -146], [1002, 315, -150], [870, 315, -150], [705, 150, -150], [675, 135, -165], [640, 128, -179], [617, 116, -175]];
const BEHIND: P3[] = [
  [580, 91, -150], [570, 102, -140],
  [510, 162, -140], [500, 172, -150], [500, 202, -150], [490, 212, -160], [490, 242, -160], [450, 272, -180], [370, 272, -200], [355, 262, -200], [250, 252, -220], [140, 252, -240], [50, 232, -260], [-120, 222, -270], [-370, 212, -280], [-410, 212, -240], [-540, 212, -240], [-675, 195, -255], [-930, 195, -255], [-1005, 195, -240], [-1095, 210, -225], [-1125, 240, -210], [-1215, 240, -210], [-1230, 255, -195], [-1320, 255, -195], [VALVE.x + 16, 262, VALVE.z], [VALVE.x + 16, VALVE.y - 35.4, VALVE.z],
];
export function rearBrakeControl(ctx: PartBuildContext): THREE.Group {
  const { x, y, z } = VALVE;
  const block = (): Geo[] => [
    box(x - 38, x + 38, y - 26, y + 22, z - 22, z + 20),
    ...[-1, 1].map((s) => box(x + s * 30 - 7, x + s * 30 + 7, y - 12, y + 8, z + 19, z + 40.5)),
    // The piston that raises the pressure stands behind the block.
    revolve([[0, 0], [17, 0], [17, 44], [13, 50], [0, 50]], 28).rotateY(-Math.PI / 2).translate(x - 37, y - 4, z),
  ];
  const coils = (): Geo[] => [-20, 4].map((d) => cylinder(0, 0, 9.5, 0, 26, 24).rotateX(-Math.PI / 2).translate(x + d, y + 21, z)).concat(box(x + 18, x + 32, y + 21, y + 33, z - 9, z + 9));
  const pipes = (): Geo[] => [
    pipe([[x - 26, y + 8, z - 27], [x - 26, y + 8, z - 33], [-1424, 384, -199], [-1416, 392, -206], [-1408, 440, -222], [-1408, 488, -238], [-1408, 504, -240], mirror(TO_ARM.rear[1], -1)]),
    pipe([[x - 6, y - 30, z], [x - 6, 279, z + 2], [-1410, 282, -141], [-1410, 424, -141], [-1424, 440, -126], [-1424, 464, -102], [-1424, 464, 138], [-1424, 512, 186], [-1424, 512, 218], [-1412, 509, 234], TO_ARM.rear[1]]),
  ];
  const ends = (): Geo[] => [...[x - 6, x + 16].map((p) => rod(v([p, y - 25, z]), v([p, y - 35, z]), 5.6, 6)), rod(v([x - 26, y + 8, z - 21]), v([x - 26, y + 8, z - 29]), 5.6, 6)].concat([-1, 1].map((q) => armUnion('rear', q)));
  return group(mesh(ctx, 'valve', 'alloy', block), mesh(ctx, 'coils', 'rubber', coils), mesh(ctx, 'valvepipes', 'metal', () => [...pipes(), ...ends()]));
}

/* ------------------------------------------------------------------- pose */

/** The brakes put on by the share `k` (0…1): pedal, push rods, pistons and pads. */
export function poseBrakes(k: number, part: (id: string) => THREE.Object3D | undefined): void {
  const turn = part('brakePedal')?.getObjectByName('turn');
  const push = part('brakePedal')?.getObjectByName('push');
  const a = -(k * PEDAL.stroke) / PEDAL.push; // forwards at the top
  if (turn) {
    const [x, y] = [PEDAL.x * S, PEDAL.y * S];
    turn.rotation.z = a;
    turn.position.set(x - (x * Math.cos(a) - y * Math.sin(a)), y - (x * Math.sin(a) + y * Math.cos(a)), 0);
  }
  if (push) push.position.x = k * PEDAL.stroke * S;
  for (const axle of ['front', 'rear'] as Axle[])
    for (const side of ['R', 'L'] as Side[])
      for (const name of ['Caliper', 'Pads'])
        for (const [half, s] of [['in', 1], ['out', -1]] as const) {
          const o = part(`${axle}${name}${side}`)?.getObjectByName(half);
          if (o) o.position.z = (side === 'R' ? 1 : -1) * s * k * (GAP - 0.03) * S;
        }
}
