/**
 * The two ways the air gets to an engine. On the ground the door in the mouth of the intake is shut, so that no stones fly in, and
 * the engine breathes through five louvres in the skin above; in flight the door is up and the louvres are shut. Door and
 * louvres come from the 3D model (scripts/compress-jet.mjs has the same numbers); shafts, links, jacks and the box under the
 * louvres are built here and assumed. Jet's frame, mm; angles in degrees.
 */
import * as THREE from 'three';
import type { Piece } from './engineLooks';
import { lerp, rod, type V3 } from './engineShapes';
import { about, place, sheet } from './gear';
import { box, flip, sign, type Side } from './lines';
import type { Detail } from './surfaces';
import { join } from './wires';

/** The door's hinge along its upper edge, inner and outer end, and how far it goes up: any more and it meets the duct's round corner. */
export const DOOR = { hinge: [[6572, 1791, 362], [6566, 1841, 900]] as [V3, V3], open: 24 };
/** The door's matrix when it is open by k (0…1). */
export function doorPose(w: Side, k: number): THREE.Matrix4 {
  const [a, b] = flip(sign(w), DOOR.hinge);
  const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).multiplyScalar(sign(w)).normalize();
  return about(a, d.toArray(), -DOOR.open * k);
}
/** The shaft the door hangs on; its ends lie in the walls of the duct. */
export function doorShaft(w: Side): Piece {
  const [a, b] = flip(sign(w), DOOR.hinge);
  return { steel: [rod(a, b, 6, 12)] };
}

/** Edges of the five louvres along the jet, how far out they reach, and the height of the skin at those edges at z0 and at z1. */
export const LOUVRE = { x: [5523, 5740, 5942, 6155, 6405, 6608], z0: 560, z1: 1000, thick: 4 };
const HEIGHT: [inner: number, outer: number][] = [[2449, 2361], [2459, 2366], [2468, 2368], [2466, 2354], [2465, 2340], [2467, 2313]];
export const LOUVRE_OPEN = 13;
const COUNT = LOUVRE.x.length - 1;
/** How deep the box is, how far its walls stand off the louvres. */
const BOX = { deep: 88, gap: 4 };
const SHAFT = { r: 4, below: 11, back: 6 };
/** Places of the lugs that join a louvre to its shaft. */
const LUGS = [620, 780, 940];
const LEVER = 34;
/** Where the levers are across the jet: outside the box. */
const LINK_Z = LOUVRE.z1 + 16;
const high = (i: number, z: number): number => lerp(HEIGHT[i][0], HEIGHT[i][1], (z - LOUVRE.z0) / (LOUVRE.z1 - LOUVRE.z0));
/** The shaft of louvre i (0: the rearmost), along its front edge, at a place across the jet. */
export const shaftAt = (i: number, z: number): V3 => [LOUVRE.x[i + 1] - SHAFT.back, high(i + 1, z) - SHAFT.below, z];
const eye = (i: number): V3 => {
  const [x, y] = shaftAt(i, LINK_Z);
  return [x, y - LEVER, LINK_Z];
};
/** Louvre i when all are open by k (0…1): its rear edge goes down. */
export function louvrePose(i: number, w: Side, k: number): THREE.Matrix4 {
  const [a, b] = flip(sign(w), [shaftAt(i, LOUVRE.z0), shaftAt(i, LOUVRE.z1)]);
  const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).multiplyScalar(sign(w)).normalize();
  return about(a, d.toArray(), LOUVRE_OPEN * k);
}
/** The links between the levers all go the same way as the lever's end. */
export function linkPose(w: Side, k: number): THREE.Matrix4 {
  const p = flip(sign(w), [eye(0)])[0];
  const q = new THREE.Vector3(...p).applyMatrix4(louvrePose(0, w, k)).sub(new THREE.Vector3(...p));
  return new THREE.Matrix4().makeTranslation(q.x, q.y, q.z);
}

/** Opens the louvres of the finished part by k (0…1). */
export function poseLouvres(o: THREE.Object3D | undefined, k: number): void {
  for (const w of ['R', 'L'] as const) {
    for (let i = 0; i < COUNT; i++) place(o?.getObjectByName(`louvre${i}${w}`), louvrePose(i, w, k));
    place(o?.getObjectByName(`links${w}`), linkPose(w, k));
  }
}

/** What is built onto louvre i: its shaft, which goes out through the wall of the box, and the lever. */
export function louvreShaft(i: number, w: Side): Piece {
  const s = sign(w);
  const [a, b] = flip(s, [shaftAt(i, LOUVRE.z0 - BOX.gap), shaftAt(i, LINK_Z + 4)]);
  const [x, y] = shaftAt(i, LINK_Z);
  // (The skin is a little rounded between the two ends of the shaft.)
  const lug = (z: number): THREE.BufferGeometry => {
    const [u, v] = shaftAt(i, z);
    return box(u - 5, u + 5, v, v + SHAFT.below - 2 + 4 * Math.sin((Math.PI * (z - LOUVRE.z0)) / (LOUVRE.z1 - LOUVRE.z0)), s * (z - 5), s * (z + 5));
  };
  return { steel: [rod(a, b, SHAFT.r, 10), ...LUGS.map(lug), box(x - 5, x + 5, y - LEVER - 5, y, s * (LINK_Z - 2), s * (LINK_Z + 2))] };
}
const JACK = { x0: 5570, x1: 5672 };
export const louvreLinks = (w: Side): Detail => {
  const s = sign(w);
  const side = LINK_Z + 5;
  const at = (i: number): V3 => [eye(i)[0], eye(i)[1], s * side];
  return {
    name: `links${w}`,
    at: [0, 0, 0],
    shape: () => ({
      bearing: [...[0, 1, 2, 3].map((i) => rod(at(i), at(i + 1), 3, 8)), rod(at(0), [JACK.x1 - 50, at(0)[1], s * side], 3, 8)],
      steel: [0, 1, 2, 3, 4].map((i) => rod([at(i)[0], at(i)[1], s * (LINK_Z - 4)], [at(i)[0], at(i)[1], s * (side + 4)], 4, 10)),
    }),
  };
};
/** The box under the louvres, and the jack that moves them all. */
export const louvreBox = (): Piece =>
  join(
    ...[1, -1].map((s): Piece => {
      const [z0, z1] = [LOUVRE.z0 - BOX.gap, LOUVRE.z1 + BOX.gap];
      const xs = LOUVRE.x.map((x, i) => (i === 0 ? x - BOX.gap : i === COUNT ? x + BOX.gap : x));
      const line = (z: number, down: number): V3[] => xs.map((x, i): V3 => [x, high(i, z) - down, z]);
      const wall = (rows: V3[][]): THREE.BufferGeometry => sheet(rows.map((r) => flip(s, r)));
      const across = (i: number, a: number, b: number): V3[][] => [z0, z1].map((z) => [a, b].map((down): V3 => [xs[i], high(i, z) - down, z]));
      // A rim under the edge of the skin, so that nothing shows through the gap beside the louvres.
      const rim = [
        wall([line(z0, 5), xs.map((x, i): V3 => [x, high(i, z0 - 14) - 6, z0 - 14])]),
        wall([line(z1, 6), xs.map((x, i): V3 => [x, high(i, z1 + 6) - 6, z1 + 6])]),
        ...[[0, -16], [COUNT, 16]].map(([i, d]) => wall([[z0, z1].map((z): V3 => [xs[i], high(i, z) - 6, z]), [z0, z1].map((z): V3 => [xs[i] + d, high(i, z) - 9, z])])),
      ];
      const y = eye(0)[1];
      const side = LINK_Z + 5;
      return {
        bay: [wall([line(z0, 2), line(z0, BOX.deep)]), wall([line(z1, 5), line(z1, BOX.deep)]), wall(across(0, 5, BOX.deep)), wall(across(COUNT, 2, BOX.deep)), ...rim],
        cable: [wall([line(z0, BOX.deep), line(z1, BOX.deep)])],
        gear: [rod([JACK.x0, y, s * side], [JACK.x1, y, s * side], 8, 14)],
        steel: [JACK.x0 + 12, JACK.x1 - 16].map((x) => box(x - 5, x + 5, y - 10, y + 10, s * z1, s * (side + 2))),
      };
    }),
  );
