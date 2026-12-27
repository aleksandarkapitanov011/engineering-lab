/**
 * The variable vanes in front of the compressor: three rows that turn about their own spindles, moved by levers, a
 * ring round each row and one hydraulic jack. Engine frame, mm.
 */
import * as THREE from 'three';
import { HPC, hpcHub, hpcTip } from '../fighter-jet/engine';
import { rod, type V3 } from '../fighter-jet/engineShapes';
import type { Piece } from '../fighter-jet/engineLooks';
import { band, block, cyl, foils, post } from './shapes';

/** Vanes of a stator row of the compressor: even, as the casing opens in two halves. */
export const vanesIn = (row: number): number => 34 + 4 * row;
export const VARIABLE = 3;
const LEVER = 30;
/** Largest turn of the vanes towards closed, at low speed. */
export const CLOSED = (28 * Math.PI) / 180;
const middle = ([a, b]: [number, number]): number => (a + b) / 2;
/** Outer face of the compressor casing. */
export const caseR = (z: number): number => hpcTip(z) + 10.5;
export const ROWS = Array.from({ length: VARIABLE }, (_, i) => {
  const z = HPC[i][1];
  const zs = middle(z);
  return { z, zs, n: vanesIn(i), r: caseR(zs) };
});

/** One vane with its spindle and lever, standing at the top: the spindle is the y axis. */
export function vane(row: number): Piece {
  const { z, zs, r } = ROWS[row];
  const foot = hpcHub(zs) + 2;
  const tip = hpcTip(zs) - 0.5;
  return {
    titanium: [
      foils({ angles: [0], z, root: [foot, foot], tip: [tip, tip], lean: [-22, -28], camber: -0.1, thick: 0.1, points: 3, sections: 2 }).translate(0, 0, -zs),
      new THREE.CylinderGeometry(9, 9, 2.4, 10).translate(0, tip, 0),
      new THREE.CylinderGeometry(4.2, 4.2, r + 11 - tip, 7).translate(0, (r + 11 + tip) / 2, 0),
      // The lever, and the pin that goes through the ring.
      new THREE.BoxGeometry(8, 3, LEVER + 8).translate(0, r + 10.5, -LEVER / 2),
      new THREE.CylinderGeometry(2.4, 2.4, 14, 6).translate(0, r + 13, -LEVER),
    ],
  };
}
/** Where the vanes of a row stand when they are turned `closed` (0…1) of the way. */
export const vanePlaces = (row: number, closed: number): THREE.Matrix4[] => {
  const { zs, n } = ROWS[row];
  const turn = new THREE.Matrix4().makeTranslation(0, 0, zs).multiply(new THREE.Matrix4().makeRotationY(closed * CLOSED));
  return Array.from({ length: n }, (_, i) => new THREE.Matrix4().makeRotationZ((-(i + 0.5) * 2 * Math.PI) / n - Math.PI / 2).multiply(turn));
};
/** The rings' turn about the axis (rad) and their way along it (mm) for the same. */
export const ringMove = (closed: number): { turn: number; along: number } => ({
  turn: (LEVER * Math.sin(closed * CLOSED)) / (ROWS[1].r + 13),
  along: LEVER * (1 - Math.cos(closed * CLOSED)),
});

/** The angle of the beam that joins the rings, and the jack that pushes it. */
export const BEAM = -26.25;
/** The rings, the beam and the jack's rod: they turn together. */
export const rings = (): Piece => {
  const zs = ROWS.map((w) => w.zs - LEVER);
  const r1 = ROWS[0].r + 24;
  const from = cyl(BEAM, r1 + 1, zs[1]);
  return {
    steel: [
      ...ROWS.map((w, i) => band(w.r + 12.2, w.r + 17, zs[i] - 5, zs[i] + 5, -180, 180, 64)),
      ...ROWS.map((w, i) => block(BEAM, (w.r + 15 + r1) / 2, zs[i], 12, r1 - w.r - 13, 9)),
      block(BEAM, r1, (zs[0] + zs[2]) / 2, 14, 7, zs[0] - zs[2] + 14),
    ],
    bearing: [rod(from, jackAt(62), 4, 10)],
    brass: [post(BEAM, r1 - 4, r1 + 8, zs[1], 6)],
  };
};
/** A point on the jack's line, so many mm from the beam: it lies across the engine, square to the beam's radius. */
function jackAt(s: number): V3 {
  const a = (BEAM * Math.PI) / 180;
  const [x, y, z] = cyl(BEAM, ROWS[0].r + 25, ROWS[1].zs - LEVER);
  return [x - s * Math.cos(a), y + s * Math.sin(a), z];
}
export const jack = (): Piece => ({
  unit: [rod(jackAt(40), jackAt(118), 12, 16)],
  steel: [rod(jackAt(38), jackAt(44), 13.5, 16), rod(jackAt(112), jackAt(122), 13.5, 16)],
});
