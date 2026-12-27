/**
 * The variable nozzle: flat plates on hinges, and how they stand at any opening. The inner plates narrow the flow to
 * the throat, the next ones widen it again, the outer ones close the gap to the casing. Between every two plates lies
 * a seal that slides on their backs. Engine frame, mm.
 *
 * The throat follows the gas cycle: small without the afterburner, about 1.7 times the area with it.
 */
import * as THREE from 'three';
import { DRY, REHEAT } from '../fighter-jet/cycle';
import { bar, lerp, loft, ring, rod, turn, type V3 } from '../fighter-jet/engineShapes';
import type { Piece } from '../fighter-jet/engineLooks';
import { at, band, block, bolts, cyl, shares } from './shapes';

export const PLATES = 16;
const HALF = Math.PI / PLATES;
/** Distance of flat plates from the axis when they enclose this area, m². */
const apothem = (area: number): number => 1000 * Math.sqrt(area / (PLATES * Math.tan(HALF)));
export const THROAT = { closed: apothem(DRY.throat), open: apothem(REHEAT.throat) };
const EXIT = { closed: 300, open: 392 };
const HINGE = { r: 355, z: 50 };
const OUTER = { r: 411, z: 40 };
const LONG = { inner: 400, exit: 500, outer: 876 };
const THICK = 6;
/** How far the seals stand off the plates: past the plates' corners, which lie further out than their middles. */
const LIFT = 12;
/** A link from the driving ring to every inner plate: where it holds the plate, and its length. */
const ARM = { along: 200, up: 30 };
const RING_R = 386;
export const RING_Z = -30;

export interface Stand {
  throat: number;
  /** Slope of the inner, the exit and the outer plates (rad; positive: outwards going back). */
  inner: number;
  exit: number;
  outer: number;
  /** The hinge between the inner and the exit plates. */
  neck: { r: number; z: number };
  /** Where the driving ring stands, and where its links hold the plates. */
  ring: number;
  eye: { r: number; z: number };
}
const eyeAt = (inner: number): { r: number; z: number } => ({
  r: HINGE.r + ARM.along * Math.sin(inner) + ARM.up * Math.cos(inner),
  z: HINGE.z - ARM.along * Math.cos(inner) + ARM.up * Math.sin(inner),
});
const slope = (throat: number): number => Math.asin((throat - HINGE.r) / LONG.inner);
const LINK = (() => {
  const e = eyeAt(slope(THROAT.closed));
  return Math.hypot(RING_R - e.r, RING_Z - e.z);
})();
/** The nozzle at an opening from 0 (without the afterburner) to 1 (with it). */
export function stand(open: number): Stand {
  // The area grows evenly, not the radius.
  const throat = Math.sqrt(lerp(THROAT.closed ** 2, THROAT.open ** 2, open));
  const exitR = lerp(EXIT.closed, EXIT.open, open);
  const inner = slope(throat);
  const eye = eyeAt(inner);
  return {
    throat,
    inner,
    exit: Math.asin((exitR - throat) / LONG.exit),
    outer: Math.asin((exitR + 24 - OUTER.r) / LONG.outer),
    neck: { r: throat, z: HINGE.z - LONG.inner * Math.cos(inner) },
    ring: eye.z + Math.sqrt(LINK ** 2 - (RING_R - eye.r) ** 2),
    eye,
  };
}

/** Sets of equal plates that move together: how many, where they are at an opening. */
export const SETS = ['innerPlate', 'innerSeal', 'exitPlate', 'exitSeal', 'outerPlate', 'outerSeal', 'link'] as const;
export type SetName = (typeof SETS)[number];
/** Places of the plates of one set in the engine frame, mm. */
export function places(set: SetName, open: number): THREE.Matrix4[] {
  const s = stand(open);
  const seal = set.endsWith('Seal');
  const [r, z, lean] = {
    innerPlate: [HINGE.r, HINGE.z, s.inner],
    exitPlate: [s.neck.r, s.neck.z, s.exit],
    outerPlate: [OUTER.r, OUTER.z, s.outer],
    link: [RING_R, s.ring, Math.atan2(s.eye.r - RING_R, s.ring - s.eye.z)],
  }[set.replace('Seal', 'Plate') as Exclude<SetName, `${string}Seal`>];
  const tilt = new THREE.Matrix4().makeTranslation(0, r, z).multiply(new THREE.Matrix4().makeRotationX(lean));
  return Array.from({ length: PLATES }, (_, i) => new THREE.Matrix4().makeRotationZ(-(2 * i + (seal ? 1 : 0)) * HALF).multiply(tilt));
}

/** A tapering plate on its hinge at the origin, running back along -z, with its lower face at height y. */
function plate(w0: number, w1: number, long: number, y: number, t: number, from = 5): THREE.BufferGeometry {
  const row = (w: number, z: number): V3[] => [[-w / 2, y, z], [w / 2, y, z], [w / 2, y + t, z], [-w / 2, y + t, z]];
  return loft([row(lerp(w0, w1, from / long), -from), row(w1, -long + 5)]);
}
const knuckle = (w: number, y = THICK / 2): THREE.BufferGeometry => rod([-w / 2, y, 0], [w / 2, y, 0], 5, 10);
const rib = (x: number, y: number, h: number, z0: number, z1: number): THREE.BufferGeometry =>
  loft([[[x - 2.5, y - 1, z0], [x + 2.5, y - 1, z0], [x + 2.5, y + 2, z0], [x - 2.5, y + 2, z0]], [[x - 2.5, y - 1, (z0 + z1) / 2], [x + 2.5, y - 1, (z0 + z1) / 2], [x + 2.5, y + h, (z0 + z1) / 2], [x - 2.5, y + h, (z0 + z1) / 2]], [[x - 2.5, y - 1, z1], [x + 2.5, y - 1, z1], [x + 2.5, y + 2, z1], [x - 2.5, y + 2, z1]]]);

/** One of every set, at the origin (`places` puts the others round). */
export const PLATE_SHAPES: Record<SetName, () => { look: 'petal' | 'burnt' | 'steel' | 'tint'; geos: THREE.BufferGeometry[] }> = {
  innerPlate: () => ({
    look: 'burnt',
    geos: [
      plate(130, 90, LONG.inner, 0, THICK),
      knuckle(112),
      ...[-1, 1].map((s) => rib(s * 24, THICK, 13, -30, -350)),
      // The eye that the link holds.
      ...[-1, 1].map((s) => loft([[[s * 10 - 3, THICK - 1, -182], [s * 10 + 3, THICK - 1, -182], [s * 10 + 3, THICK - 1, -218], [s * 10 - 3, THICK - 1, -218]], [[s * 10 - 3, 37, -193], [s * 10 + 3, 37, -193], [s * 10 + 3, 37, -207], [s * 10 - 3, 37, -207]]])),
      rod([-13, ARM.up, -ARM.along], [13, ARM.up, -ARM.along], 4, 8),
    ],
  }),
  innerSeal: () => ({ look: 'petal', geos: [plate(40, 50, LONG.inner, LIFT, 4, 14), rib(0, LIFT + 4, 7, -40, -370)] }),
  exitPlate: () => ({ look: 'burnt', geos: [plate(88, 112, LONG.exit, 0, THICK), knuckle(76), ...[-1, 1].map((s) => rib(s * 26, THICK, 10, -30, -470))] }),
  exitSeal: () => ({ look: 'petal', geos: [plate(46, 64, LONG.exit, LIFT, 4, 14), rib(0, LIFT + 4, 5, -40, -480)] }),
  outerPlate: () => ({
    look: 'tint',
    geos: [
      plate(156, 122, LONG.outer, 0, 5),
      knuckle(130, 2.5),
      // A strip that stiffens the plate along its middle, straps across it, a doubled rear edge.
      loft([60, 780].map((z): V3[] => [[-9, 4.6, -z], [9, 4.6, -z], [6, 10, -z], [-6, 10, -z]])),
      ...[150, 440, 700].flatMap((z) => [-1, 1].map((s) => new THREE.BoxGeometry(44, 3, 26).translate(s * 32, 6, -z))),
      new THREE.BoxGeometry(112, 3, 40).translate(0, 6, -846),
      ...[-46, 46].flatMap((x) => [90, 300, 510, 720].map((z) => new THREE.CylinderGeometry(4, 4, 2, 8).translate(x * lerp(1, 0.8, z / 876), 6, -z)))],
  }),
  outerSeal: () => ({ look: 'petal', geos: [plate(46, 70, LONG.outer, LIFT, 4, 16), ...[240, 400, 560, 720].map((z) => new THREE.CylinderGeometry(4, 4, 2, 8).translate(0, LIFT + 4.6, -z))] }),
  link: () => ({ look: 'steel', geos: [rod([0, 0, 0], [0, 0, -LINK], 4, 8), rod([-7, 0, 0], [7, 0, 0], 5.5, 10), rod([-6, 0, -LINK], [6, 0, -LINK], 5.5, 10)] }),
};
/** Where the sensors of the ring's place stand (wiring.ts). */
export const STROKE = [22.5, 202.5];
const JACKS = Array.from({ length: 8 }, (_, i) => i * 45);
/** What stands still: the hinge ring, the outer ring with its brackets, the hydraulic jacks on the casing. */
export const nozzleFrame = (): Piece => ({
  burnt: [turn([[380, 90], [380, 58], [352, 54], [352, 62], [371, 90]], 64)],
  casing: [ring(404, 418, 44, 92, 64), ...shares(16).map((a) => block(a, 392, 79, 26, 30, 21))],
  bolt: [bolts(411, 91, 92, shares(16), 5)],
  unit: JACKS.map((a) => at(bar(9, 108, 262, 0, 399, 14), [a])),
  steel: JACKS.flatMap((a) => [at(bar(10.5, 108, 116, 0, 399, 14), [a]), at(bar(10.5, 252, 262, 0, 399, 14), [a]), block(a, 392, 140, 14, 9, 12), block(a, 392, 236, 14, 9, 12)]),
});
/** What the jacks push to and fro: the ring and their rods. */
export const nozzleRing = (): Piece => ({
  steel: [band(380, 393, RING_Z - 7, RING_Z + 7, -180, 180, 64), ...STROKE.map((a) => block(a, 397, RING_Z, 14, 12, 10)), ...JACKS.map((a) => block(a, 397, RING_Z, 16, 12, 12))],
  bearing: [...JACKS.map((a) => at(rod(cyl(0, 399, RING_Z), cyl(0, 399, 150), 3.5, 8), [a])), ...STROKE.map((a) => at(rod(cyl(0, 399, RING_Z), cyl(0, 399, 190), 2.6, 8), [a]))],
});
