/**
 * Fasteners of the bike, built as turned solids in mm: hex heads and nuts with the 30° chamfer that rounds
 * their corners into arcs, flange bolts and nuts, flat washers, button-head socket screws and the threaded
 * end of a stud showing past its nut. Each part is built on the +Y axis with its bearing face at y = 0 and
 * set on the bike with `place` (seat point and outward direction); `hexNut` is centred instead, as the
 * plain six-sided cylinder it replaces. Geometry is non-indexed (position + normal), ready to merge.
 */
import * as THREE from 'three';
import { creased } from '../../three/geom';

type Radius = number | ((a: number) => number);
/** One ring of a turned solid: its height and its radius round the axis (a function for hex shapes). */
interface Ring {
  y: number;
  r: Radius;
}

const TAN30 = Math.tan(Math.PI / 6);

/**
 * A solid of revolution through the rings, listed along the profile from the bottom of the axis, outwards,
 * up and back in over the top (the material on the left): the normals then point out of the part.
 */
function turned(rings: Ring[], seg: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const at = (ring: Ring, i: number): THREE.Vector3 => {
    const a = (i / seg) * Math.PI * 2;
    const r = typeof ring.r === 'number' ? ring.r : ring.r(a);
    return new THREE.Vector3(r * Math.sin(a), ring.y, r * Math.cos(a));
  };
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    // Rings that meet on the axis leave zero-area triangles: they would only spoil the normals.
    if (new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).lengthSq() < 1e-12) return;
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < seg; i++) {
      const a = at(rings[k], i);
      const b = at(rings[k], i + 1);
      const c = at(rings[k + 1], i + 1);
      const d = at(rings[k + 1], i);
      tri(a, b, c);
      tri(a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // Hard edges between the flats of a hex (60°) and where a chamfer meets a face (30°); smooth round the
  // cones and the dome of a button head (15° a step).
  return creased(g, 25);
}

/** Radius of a hexagon s across the flats at angle a, its corners at 0°, 60° … (as a six-sided cylinder). */
const hex =
  (s: number) =>
  (a: number): number => {
    const t = (((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6;
    return s / 2 / Math.cos(t);
  };

/**
 * The flanks of a hex from y0 to y1, with the 30° chamfer at either end: a cone from a circle of 0.9 s on the
 * face that cuts the six corners into the arcs seen on every real nut.
 */
function hexWall(s: number, y0: number, y1: number, low: boolean, high: boolean): Ring[] {
  const rc = 0.45 * s;
  const c = Math.min((s / Math.sqrt(3) - rc) * TAN30, (y1 - y0) / 3);
  const h = hex(s);
  const ring = (y: number): Ring => ({
    y,
    r: (a) => Math.min(h(a), rc + Math.min(high ? y1 - y : Infinity, low ? y - y0 : Infinity) / TAN30),
  });
  const out: Ring[] = [];
  const steps = 2;
  if (low) for (let j = 0; j <= steps; j++) out.push(ring(y0 + (c * j) / steps));
  else out.push(ring(y0));
  if (high) for (let j = steps; j >= 0; j--) out.push(ring(y1 - (c * j) / steps));
  else out.push(ring(y1));
  return out;
}

/** Orients a part built on +Y: its bearing face on `at`, its axis along `dir` (pointing away from the seat). */
export function place(g: THREE.BufferGeometry, at: THREE.Vector3, dir: THREE.Vector3): THREE.BufferGeometry {
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  return g.translate(at.x, at.y, at.z);
}

/** A plain hex nut, chamfered both sides; centred on the origin, axis Y, r to the corners (as the cylinder). */
export function hexNut(r: number, t: number): THREE.BufferGeometry {
  const s = r * Math.sqrt(3);
  return turned([{ y: -t / 2, r: 0 }, ...hexWall(s, -t / 2, t / 2, true, true), { y: t / 2, r: 0 }], 24);
}

/** A flat washer (ISO 7089 proportions when dOut ≈ 2 d), its edges just broken. */
export function washer(dIn: number, dOut: number, t: number): THREE.BufferGeometry {
  const a = dIn / 2;
  const b = dOut / 2;
  const e = Math.min(0.25, t / 4);
  return turned(
    [
      { y: 0, r: a + e },
      { y: 0, r: b - e },
      { y: e, r: b },
      { y: t - e, r: b },
      { y: t, r: b - e },
      { y: t, r: a + e },
      { y: t - e, r: a },
      { y: e, r: a },
      { y: 0, r: a + e },
    ],
    20,
  );
}

/**
 * A hex flange head (bolt head or flange nut, ISO 4162 / 4161 proportions): a thin flange of diameter
 * 1.45 s that rises in a shallow cone to the hex, and the hex with its chamfer on top. k: overall height.
 */
export function flangeHex(s: number, k: number): THREE.BufferGeometry {
  const f = Math.max(0.6, 0.2 * k);
  const D = 1.45 * s;
  return turned(
    [
      { y: 0, r: 0 },
      { y: 0, r: D / 2 - 0.2 },
      { y: 0.2, r: D / 2 },
      { y: f * 0.45, r: D / 2 },
      { y: f, r: hex(s) },
      ...hexWall(s, f, k, false, true),
      { y: k, r: 0 },
    ],
    24,
  );
}

/**
 * The end of a stud or bolt standing out of its nut: a metric thread (60° flanks, pitch p) for `len`, its
 * tip chamfered at 45° down past the root of the thread, as cut.
 */
export function threadEnd(d: number, len: number, p: number, seg = 12): THREE.BufferGeometry {
  const major = d / 2;
  const minor = major - 0.54 * p;
  const tip = Math.min(len * 0.4, major - minor + 0.4);
  const rings: Ring[] = [{ y: 0, r: major }];
  let y = 0;
  while (y + p <= len - tip) {
    rings.push({ y: y + p / 2, r: minor }, { y: y + p, r: major });
    y += p;
  }
  rings.push({ y: len, r: minor - 0.15 }, { y: len, r: 0 });
  return turned(rings, seg);
}

/** A threaded rod (adjuster bolt) of length len from y = 0, chamfered at the far end. */
export const threadedRod = (d: number, len: number, p: number): THREE.BufferGeometry => threadEnd(d, len, p, 10);

/**
 * A button-head socket screw (ISO 7380) of thread d, on a washer: the low dome, a flat land round the hex
 * socket, the socket and the cone its drill left at the bottom.
 */
export function buttonScrew(d: number, withWasher = true): THREE.BufferGeometry[] {
  const R = 0.875 * d; // head diameter 1.75 d
  const k = 0.55 * d;
  const sock = 0.65 * d; // socket across flats
  const land = sock / Math.sqrt(3) + 0.12 * d;
  const tw = withWasher ? Math.max(0.8, 0.2 * d) : 0;
  const dome: Ring[] = [{ y: 0, r: 0 }, { y: 0, r: R }];
  const e = 0.12 * k;
  for (let j = 0; j <= 4; j++) {
    const phi = (j / 4) * (Math.PI / 2);
    dome.push({ y: e + (k - e) * Math.sin(phi), r: land + (R - land) * Math.cos(phi) });
  }
  const depth = 0.42 * d;
  const head = turned(
    [
      ...dome,
      { y: k, r: hex(sock) },
      { y: k - depth, r: hex(sock) },
      { y: k - depth - 0.25 * sock, r: 0 },
    ],
    24,
  ).translate(0, tw, 0);
  return withWasher ? [washer(d * 1.1, d * 2.2, tw), head] : [head];
}

/**
 * A socket head cap screw (ISO 4762) of thread d: the plain cylindrical head 1.5 d across and d high, its top
 * edge rounded off, the hex socket (0.8 d across the flats) and the cone its drill left at the bottom. Built on
 * +Y from its bearing face.
 */
export function socketCap(d: number): THREE.BufferGeometry {
  const R = 0.75 * d;
  const e = 0.1 * d;
  const sock = 0.8 * d;
  const depth = 0.5 * d;
  return turned(
    [
      { y: 0, r: 0 },
      { y: 0, r: R - 0.15 },
      { y: 0.15, r: R },
      { y: d - e, r: R },
      { y: d - e * 0.3, r: R - e * 0.7 },
      { y: d, r: R - e },
      { y: d, r: hex(sock) },
      { y: d - depth, r: hex(sock) },
      { y: d - depth - 0.25 * sock, r: 0 },
    ],
    24,
  );
}
