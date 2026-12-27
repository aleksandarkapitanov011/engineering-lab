/**
 * The air brakes: four plates in the tail between the engines, two above and two below, beside the box of the parachute.
 * The plates are cut out of the 3D model (BRAKE in scripts/compress-jet.mjs has the same numbers); hinges, ribs, jacks and
 * the wells they close are built here. All of it is assumed. Jet's frame, mm; angles in degrees.
 */
import * as THREE from 'three';
import type { Piece } from './engineLooks';
import { loft, rod, type P, type V3 } from './engineShapes';
import { about, carry, sheet } from './gear';
import { box, flip, shaped, sign, type Side } from './lines';
import type { Detail } from './surfaces';
import { join, plus } from './wires';

export const BRAKE = { x0: -1200, x1: -700, z0: 122, z1: 345, thick: 8 };
/** How far they open. */
export const OPEN = 50;
/** The skin above and below, and the wall half way between, at a place along the jet (measured beside the middle). */
const TOP = (x: number): number => 2067 + 0.1475 * (x + 700);
const LOW = (x: number): number => 1943 - 0.035 * (x + 700);
const MID = (x: number): number => (TOP(x) + LOW(x)) / 2;

export type Plate = 'brakeTop' | 'brakeLow';
/** Hinge (x, y), the way it opens, the jack: foot on the front wall, eye on the plate, and where across. */
export const PLATES: Record<Plate, { hinge: P; way: 1 | -1; foot: P; eye: P; z: number }> = {
  brakeTop: { hinge: [-702, 2063], way: 1, foot: [-716, 2022], eye: [-880, 2019], z: 205 },
  brakeLow: { hinge: [-702, 1947], way: -1, foot: [-716, 1985], eye: [-880, 1970], z: 262 },
};
const BARREL = 112;

/** Where the pieces of one plate are when it is open by k (0…1): movements from the closed place. */
export function brakePose(id: Plate, w: Side, k: number): { plate: THREE.Matrix4; barrel: THREE.Matrix4; rod: THREE.Matrix4 } {
  const { hinge: [x, y], way, foot, eye, z } = PLATES[id];
  const at = ([a, b]: P): V3 => [a, b, sign(w) * z];
  const plate = about([x, y, 0], [0, 0, 1], -way * OPEN * k);
  const end = new THREE.Vector3(...at(eye)).applyMatrix4(plate).toArray();
  return { plate, barrel: carry(at(foot), at(eye), at(foot), end), rod: carry(at(eye), at(foot), end, at(foot)) };
}

/** What is built onto a plate: two ribs with the eye for the jack between them, and the hinge's barrels. */
export function plateRibs(id: Plate, w: Side): Piece {
  const s = sign(w);
  const { hinge: [hx, hy], way, eye, z } = PLATES[id];
  const inner = (x: number): number => (way > 0 ? TOP(x) : LOW(x)) - way * (BRAKE.thick - 2);
  const outline: P[] = [[-730, inner(-730)], [-1010, inner(-1010)], [-1010, inner(-1010) - way * 5], [-905, eye[1] - way * 9], [-855, eye[1] - way * 9], [-760, inner(-760) - way * 14], [-730, inner(-730) - way * 10]];
  const rib = (a: number, b: number): THREE.BufferGeometry => loft([a, b].map((k) => outline.map(([x, y]): V3 => [x, y, s * k])));
  return {
    primer: [rib(z - 13, z - 9), rib(z + 9, z + 13), ...[150, 315].filter((k) => Math.abs(k - z) > 30).map((k) => loft([k - 2, k + 2].map((q): V3[] => [[-730, inner(-730), s * q], [-1150, inner(-1150), s * q], [-1150, inner(-1150) - way * 3, s * q], [-730, inner(-730) - way * 9, s * q]])))],
    steel: [rod([eye[0], eye[1], s * (z - 15)], [eye[0], eye[1], s * (z + 15)], 4, 8), ...[[132, 160], [307, 335]].map(([a, b]) => rod([hx, hy, s * a], [hx, hy, s * b], 5, 10))],
  };
}
/** The jacks: barrel and rod of each plate, as separate groups. */
export function brakeJacks(): Detail[] {
  return (['R', 'L'] as Side[]).flatMap((w) =>
    (Object.keys(PLATES) as Plate[]).flatMap((id): Detail[] => {
      const { foot, eye, z } = PLATES[id];
      const [f, e] = flip(sign(w), [[...foot, z], [...eye, z]]);
      const d = new THREE.Vector3(...e).sub(new THREE.Vector3(...f)).normalize().toArray();
      return [
        { name: `${id}Barrel${w}`, at: [0, 0, 0], shape: () => ({ gear: [shaped(f, d, [[0.5, 5], [7, 5], [10, 12], [10, BARREL - 8], [8, BARREL], [6, BARREL]], 16)], steel: [new THREE.SphereGeometry(6, 12, 8).translate(...f)] }) },
        { name: `${id}Rod${w}`, at: [0, 0, 0], shape: () => ({ bearing: [rod(plus(f, d, 34), plus(e, d, -5), 5.5, 12)], steel: [new THREE.SphereGeometry(7.5, 12, 8).translate(...e)] }) },
      ];
    }),
  );
}
/** The wells the plates close: a wall between the upper and the lower ones, and walls all round. */
export function brakeWells(): Piece {
  const [z0, z1] = [BRAKE.z0 - 5, BRAKE.z1 + 5];
  const [x0, x1] = [BRAKE.x0 - 5, BRAKE.x1 + 5];
  return join(
    ...[1, -1].map((s): Piece => {
      const wall = (rows: V3[][]): THREE.BufferGeometry => sheet(rows.map((r) => flip(s, r)));
      const col = (x: number, z: number): V3[] => [[x, LOW(x) + 1, z], [x, TOP(x) - 1, z]];
      return {
        bay: [wall([[[x0, MID(x0), z0], [x0, MID(x0), z1]], [[x1, MID(x1), z0], [x1, MID(x1), z1]]]), wall([col(x0, z0), col(x1, z0)]), wall([col(x0, z1), col(x1, z1)]), wall([col(x1, z0), col(x1, z1)]), wall([col(x0, z0), col(x0, z1)])],
        // Brackets of the jacks and of the hinges, on the front wall.
        steel: Object.values(PLATES).flatMap(({ foot: [x, y], z, hinge: [hx, hy], way }) => [
          ...[-9, 9].map((k) => box(x - 7, x1, y - 6, y + 6, s * (z + k - 2), s * (z + k + 2))),
          ...[146, 321].map((k) => box(hx - 3, x1, hy - 5 - way * 6, hy + 3 - way * 6, s * (k - 26), s * (k - 16))),
        ]),
      };
    }),
  );
}
