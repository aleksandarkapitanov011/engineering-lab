/**
 * The control surfaces: the lines about which they turn, how far, and what is built for it – round noses under the skin of
 * the wings and the fins, the tracks of the slats, the levers and the rods of the servos. Jet's frame, mm; angles in degrees.
 */
import * as THREE from 'three';
import type { Piece } from './engineLooks';
import { lerp, loft, rod, type V3 } from './engineShapes';
import { sign, type Side } from './lines';
import { join, plus } from './wires';

export type Surface = 'aileron' | 'flap' | 'slat' | 'rudder' | 'stab';
/**
 * Two points of the right one's hinge. The aileron's and the rudder's are inside them, where scripts/compress-jet.mjs has cut
 * the skin; the flap's is below its front edge, where the source has the eye under the wing; the slat's is below the wing,
 * so that it goes forwards as it goes down; the stabiliser's is its shaft.
 */
export const HINGES: Record<Surface, [V3, V3]> = {
  aileron: [[946.6, 1976.3, 3480], [606.8, 1893.2, 4730]],
  flap: [[1426, 1993, 1818], [1018, 1917, 3300]],
  slat: [[4318.1, 1900.3, 2000], [2505.5, 1752.3, 4000]],
  rudder: [[-1236.8, 2480, 1679.2], [-1536.6, 3715, 1799.8]],
  stab: [[-763, 1914, 1480], [-763, 1914, 1720]],
};
/** Largest angles (assumed, within what is usual for the class): trailing edge up and down; the rudder to each side. */
export const TRAVEL = { aileron: 20, flap: 25, slat: 20, rudder: 20, stab: { up: 15, down: 8, roll: 5 } } as const;

/** A point of the hinge, and its direction: to the right, or up along the fin. */
export function hinge(id: Surface, w: Side): { p: V3; d: THREE.Vector3 } {
  const s = sign(w);
  const [a, b] = HINGES[id].map(([x, y, z]) => new THREE.Vector3(x, y, s * z));
  const d = b.sub(a).normalize();
  return { p: a.toArray(), d: id === 'rudder' ? d : d.multiplyScalar(s) };
}
/** Where a point goes when the surface turns: `deg` > 0 is the trailing edge down, the rudder's to the right. */
export function turned(id: Surface, w: Side, deg: number, q: V3): V3 {
  const { p, d } = hinge(id, w);
  const o = new THREE.Vector3(...p);
  return new THREE.Vector3(...q).sub(o).applyAxisAngle(d, (deg * Math.PI) / 180).add(o).toArray();
}
/** The point of a hinge at a place across the jet (`z`) or, on the fin, at a height. */
export function onHinge(id: Surface, at: number): V3 {
  const [a, b] = HINGES[id];
  const k = id === 'rudder' ? 1 : 2;
  const f = (at - a[k]) / (b[k] - a[k]);
  return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
}
const mirror = (w: Side, [x, y, z]: V3): V3 => [x, y, sign(w) * z];

// ------------------------------------------------------------------------------------------------- servos and their rods
/** A servo's rod: from the eye on the surface to the place inside the cylinder towards which it points. The right one's. */
export interface Rod {
  surface: Surface;
  eye: V3;
  to: V3;
  r: number;
}
const AIL = onHinge('aileron', 3980);
const RUD = onHinge('rudder', 2880);
/** Eyes: on the front face of the flap, on short horns of the round noses, on the lever of the stabiliser's shaft. */
export const RODS = {
  flapRod: { surface: 'flap', eye: [1361, 2072, 2050], to: [1700, 2072, 2050], r: 12 },
  aileronRod: { surface: 'aileron', eye: [AIL[0] + 23, AIL[1] + 15, 3980], to: [1240, 1950, 3980], r: 6 },
  rudderRod: { surface: 'rudder', eye: [RUD[0] + 24, 2880, RUD[2] + 10], to: [-820, 2880, 1728], r: 8 },
  stabRod: { surface: 'stab', eye: [-763, 1990, 1500], to: [-230, 1985, 1500], r: 14 },
} satisfies Record<string, Rod>;
export type RodId = keyof typeof RODS;

/** A detail that moves inside its part: a group with this name, whose origin is at `at`. */
export interface Detail {
  name: string;
  at: V3;
  shape: () => Piece;
}
export function rodDetail(id: RodId, w: Side): Detail {
  const { eye, to, r } = RODS[id];
  const [a, b] = [mirror(w, eye), mirror(w, to)];
  return { name: id, at: a, shape: () => ({ bearing: [rod(a, b, r, 12)], steel: [new THREE.SphereGeometry(r * 1.35, 14, 9).translate(...a)] }) };
}
/** Place and direction of a rod when its surface is turned by `deg`. */
export function rodPose(id: RodId, w: Side, deg: number): { at: V3; q: THREE.Quaternion } {
  const { surface, eye, to } = RODS[id];
  const [a, b] = [mirror(w, eye), new THREE.Vector3(...mirror(w, to))];
  const at = turned(surface, w, deg, a);
  const way = (p: V3): THREE.Vector3 => b.clone().sub(new THREE.Vector3(...p)).normalize();
  return { at, q: new THREE.Quaternion().setFromUnitVectors(way(a), way(at)) };
}

/** The shaft of the stabiliser, with the lever that the servo pushes. It turns with it. */
export const stabLever = (w: Side): Detail => {
  const [x, y, z] = mirror(w, HINGES.stab[0]);
  const s = sign(w);
  const [, top] = RODS.stabRod.eye;
  const cheek = (dz: number): THREE.BufferGeometry => loft([-5, 5].map((t): V3[] => [[x - 24, y, z + s * dz + t], [x - 15, top + 14, z + s * dz + t], [x + 15, top + 14, z + s * dz + t], [x + 24, y, z + s * dz + t]]));
  return {
    name: 'stabLever',
    at: [x, y, z],
    shape: () => ({
      steel: [rod([x, y, z - s * 16], [x, y, s * 1700], 12, 18), cheek(-6), cheek(46)],
      brass: [rod([x, top, z - s * 13], [x, top, z + s * 53], 7, 12)],
    }),
  };
};

// ------------------------------------------------------------------------------------------------------ noses and tracks
/** Round noses [from, to, radius there], along z or, on the fin, y. They are thinner than the skin over them. */
export const NOSES: Record<'aileron' | 'rudder', { ends: [number, number][]; r: (at: number) => number }> = {
  aileron: { ends: [[3482, 4070], [4142, 4692]], r: (z) => lerp(29, 20.8, (z - 3480) / 1250) },
  rudder: { ends: [[2484, 2625], [2745, 3226], [3284, 3710]], r: (y) => lerp(31.5, 19, (y - 2480) / 1235) },
};
/** The nose of an aileron or a rudder, with the horn for the servo's rod. */
export function nose(id: 'aileron' | 'rudder', w: Side): Piece {
  const { ends, r } = NOSES[id];
  const { eye } = RODS[id === 'aileron' ? 'aileronRod' : 'rudderRod'];
  const along = id === 'aileron' ? 2 : 1;
  const [h, e] = [mirror(w, onHinge(id, eye[along])), mirror(w, eye)];
  const cone = ([from, to]: [number, number]): THREE.BufferGeometry => {
    const [a, b] = [new THREE.Vector3(...mirror(w, onHinge(id, from))), new THREE.Vector3(...mirror(w, onHinge(id, to)))];
    return new THREE.CylinderGeometry(r(to), r(from), a.distanceTo(b), 28).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate(...a.add(b).multiplyScalar(0.5).toArray());
  };
  const lug = (t: number): THREE.BufferGeometry => {
    const off: V3 = id === 'aileron' ? [0, 0, t] : [0, t, 0];
    return rod(plus(h, off, 1), plus(e, off, 1), 5, 8);
  };
  return join({ unit: ends.map(cone) }, { steel: [lug(-14), lug(14)] });
}

const SLAT = (() => {
  const [a, b] = HINGES.slat.map((p) => new THREE.Vector3(...p));
  const d = b.sub(a).normalize();
  // Forwards, level and square to the leading edge; and up, square to both.
  const f = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(-1);
  if (f.x < 0) f.negate();
  const u = new THREE.Vector3().crossVectors(d, f).normalize();
  if (u.y < 0) u.negate();
  return { f, u };
})();
/** A point round the slat's hinge at the place `z`: radius, angle from straight up (forwards > 0). */
export function roundSlat(w: Side, z: number, r: number, deg: number): V3 {
  const [s, c] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
  return mirror(w, new THREE.Vector3(...onHinge('slat', z)).addScaledVector(SLAT.f, r * s).addScaledVector(SLAT.u, r * c).toArray());
}
/** Where the tracks stand (at the wing's front face), their radius, half their height, and the shaft that drives them. */
export const TRACKS = [2000, 2750, 3450, 4020];
export const TRACK = { r: 229.5, half: 6, wide: 9, from: -29, to: 5, shaft: { r: 209, deg: -20 } };
/** Curved tracks behind the slat: they are part of a circle round its hinge, so they slide out of the wing along themselves. */
export function slatTracks(w: Side): Piece {
  const { r, half, wide, from, to } = TRACK;
  const across = new THREE.Vector3(...HINGES.slat[1]).sub(new THREE.Vector3(...HINGES.slat[0])).normalize();
  const side: V3 = [across.x, across.y, sign(w) * across.z];
  const n = 8;
  return {
    bearing: TRACKS.map((z) =>
      loft(Array.from({ length: n + 1 }, (_, i): V3[] => {
        const deg = lerp(from, to, i / n);
        const [lo, hi] = [roundSlat(w, z, r - half, deg), roundSlat(w, z, r + half, deg)];
        return [plus(lo, side, -wide), plus(lo, side, wide), plus(hi, side, wide), plus(hi, side, -wide)];
      })),
    ),
  };
}
