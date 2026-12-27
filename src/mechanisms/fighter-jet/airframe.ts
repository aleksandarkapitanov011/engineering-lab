/**
 * The frames, ribs and shelves under the skin that carry the wiring and the electronics. The model has only the skin, so
 * each frame is worked out from a cut through it: a strip that follows the skin on the inside. Jet's frame, mm.
 */
import * as THREE from 'three';
import type { Piece } from './engineLooks';
import { loft, rod, type P, type V3 } from './engineShapes';
import { cut, reach } from './glb';

type Axis = 'x' | 'y' | 'z';
type Lines = number[][];
const place = (axis: Axis, value: number, [u, v]: P): V3 => (axis === 'x' ? [value, v, u] : axis === 'y' ? [u, value, v] : [u, v, value]);

/** The corners of a line, without the points that lie within `tol` of it (Douglas and Peucker's way). */
function corners(points: P[], tol: number): P[] {
  const [a, b] = [points[0], points[points.length - 1]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let [far, at] = [0, 0];
  points.forEach((p, i) => {
    const d = l > 1e-6 ? Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l : Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (d > far) [far, at] = [d, i];
  });
  return far <= tol ? [a, b] : [...corners(points.slice(0, at + 1), tol).slice(0, -1), ...corners(points.slice(at), tol)];
}

/** How far a frame stays off the skin. */
const OFF = 7;
/** A strip along the line on the skin, `deep` towards the side where `inside` lies. */
function strip(axis: Axis, value: number, line: P[], inside: P, deep: number, closed = false, thick = 14): THREE.BufferGeometry {
  const pts = corners(line, 3);
  if (closed) pts.pop();
  const n = pts.length;
  // Inwards from each piece of the line.
  const inwards = pts.map((p, i): P => {
    const q = pts[(i + 1) % n];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const m: P = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
    return m[0] * (inside[0] - p[0]) + m[1] * (inside[1] - p[1]) < 0 ? [-m[0], -m[1]] : m;
  });
  const loops = pts.map((p, i): V3[] => {
    const a = inwards[closed ? (i + n - 1) % n : Math.max(0, i - 1)];
    const b = inwards[closed ? i : Math.min(n - 2, i)];
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
    // At a corner the strip keeps its depth, square to both pieces.
    const k = Math.min(1.6, 2 / l) / l;
    const at = (d: number): P => [p[0] + (a[0] + b[0]) * k * d, p[1] + (a[1] + b[1]) * k * d];
    return [place(axis, value - thick / 2, at(OFF)), place(axis, value + thick / 2, at(OFF)), place(axis, value + thick / 2, at(OFF + deep)), place(axis, value - thick / 2, at(OFF + deep))];
  });
  return closed ? loft([...loops, loops[0]], true) : loft(loops);
}

/** The skin as seen from a point inside, between two angles (degrees from up, positive to +u). */
function seen(lines: Lines, [u, v]: P, a0: number, a1: number, keep: (p: P) => boolean = () => true): P[] {
  const out: P[] = [];
  for (let a = a0; a <= a1; a += 0.5) {
    const [s, c] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
    const r = reach(lines, u, v, s, c);
    const p: P = [u + s * r, v + c * r];
    if (Number.isFinite(r) && keep(p)) out.push(p);
  }
  return out;
}

const skin = (x: number): Lines => cut('fuselage', 'x', x);
/** The skin over a place in the body (or a wing, a fin): how high it is there. */
export const roof = (x: number, y: number, z: number): number => y + reach(skin(x), z, y, 0, 1);
export const floor = (x: number, y: number, z: number): number => y - reach(skin(x), z, y, 0, -1);
export const side = (x: number, y: number, z: number): number => z + Math.sign(z) * reach(skin(x), z, y, Math.sign(z), 0);

/** Frames of the body: place, height of the point they are seen from, how far out they reach, how low. */
export const FRAMES: [x: number, y: number, zMax: number, yMin: number][] = [
  [6800, 2300, 470, 2450], [5850, 2500, 470, 2470], [5200, 2500, 470, 2470], [4750, 2500, 470, 2460],
  ...[4100, 3450, 2800].map((x): [number, number, number, number] => [x, 2150, 1500, 2100]),
  [2150, 2130, 1540, 2080], [1500, 2120, 1540, 2080], [850, 2080, 1520, 2060], [560, 2070, 1520, 2050], [200, 2055, 1500, 2050], [-350, 2025, 320, 2040],
];
/** This frame is shallower: the main wheels lie under it when they are folded. */
const OVER_WHEELS = 4100;
/** Ribs of a wing (z, a height inside it there) and of a fin (y, a place inside across the jet, rear and front end). */
export const WING_RIBS: [z: number, y: number, x: number][] = [[2300, 2069, 2106], [3100, 2023, 2000], [3900, 1976, 1880], [4700, 1920, 1500]];
const FIN_RIBS: [y: number, z: number, x: number][] = [[2500, 1695, -300], [3200, 1765, -800], [3900, 1832, -1150]];

/** A closed rib in a thin shell: its line goes along the upper side and back along the lower one. */
function rib(id: string, axis: 'y' | 'z', value: number, [u, v]: P, deep: number, ends: P): THREE.BufferGeometry {
  const lines = cut(id, axis, value);
  const [u0, u1] = [u - reach(lines, u, v, -1, 0) + ends[0], u + reach(lines, u, v, 1, 0) - ends[1]];
  const n = Math.round((u1 - u0) / 45);
  const [up, down]: P[][] = [[], []];
  let mid = v;
  const walk = (from: number, to: number): void => {
    mid = v;
    for (let i = from; i !== to; i += Math.sign(to - from)) {
      const x = u0 + ((u1 - u0) * i) / n;
      const [a, b] = [reach(lines, x, mid, 0, 1), reach(lines, x, mid, 0, -1)];
      if (!Number.isFinite(a + b)) continue;
      const at: [P, P] = [[x, mid + a], [x, mid - b]];
      if (to > from) (up.push(at[0]), down.push(at[1]));
      else (up.unshift(at[0]), down.unshift(at[1]));
      mid += (a - b) / 2;
    }
  };
  const start = Math.round(((u - u0) / (u1 - u0)) * n);
  walk(start, -1);
  walk(start + 1, n + 1);
  const line = [...up, ...down.reverse()];
  return strip(axis, value, [...line, line[0]], [u, v], deep, true, 8);
}

/** Shelves of the electronics: nose, above the nose gear's bay, behind the cockpit. [x0, x1, height, half width] */
export const SHELVES = { nose: [9380, 10262, 2000, 315], tray: [4560, 6490, 2472, 225], rear: [6500, 7030, 2492, 235] } as const;

/** Under the tanks and the machines between the engines: beams along the belly, and members across them. */
export const KEEL = { z: 120, x0: 900, x1: 4508, top: 27, cross: [[960, 150], [1130, 150], [1660, 300], [1890, 300]] as [x: number, half: number][] };
/** The shelf on each side of the nose gear's bay. */
export const DECK = { x0: 5940, x1: 6780, z0: 306, z1: 1002, y: 1956 };

/** Beams along the body that join its frames: across the jet, from, to. */
const BEAMS: [z: number, x0: number, x1: number][] = [[0, 6800, -350], ...[1, -1].flatMap((s): [number, number, number][] => [[s * 1000, 3450, 200], [s * 1485, 3450, -640]])];
/** How far a beam's middle is under the skin. */
export const BEAM = 26;
const beam = (points: V3[], r = 10): THREE.BufferGeometry => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length, r, 6);
const along = (from: number, to: number, pace: number): number[] => {
  const n = Math.max(2, Math.round(Math.abs(to - from) / pace));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};
/** The rear spar of a wing (z → x, y) and of a fin (y → x, z), just in front of the flaps and the rudder; the servos' rods pass it. */
export const rearSpar = (z: number): V3 => [1370 - 0.27 * (z - 2050) + 67, 2051.8 - 0.0539 * (z - 1850), z];
export const finSpar = (y: number): V3 => [-1194 - 0.2557 * (y - 2500) + 34, y, 1664 + 0.0965 * (y - 2500)];

export function frames(): Piece {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const both = [1, -1];
  return {
    primer: [
      ...FRAMES.map(([x, y, zMax, yMin]) => strip('x', x, seen(skin(x), [0, y], -100, 100, ([z, h]) => Math.abs(z) < zMax && h > yMin), [0, y], x === OVER_WHEELS ? 11 : 45)),
      // The nose: whole rings; under the front of the cockpit only the lower part of one.
      ...([[10250, 2150, 45], [10900, 2070, 80], [11850, 2010, 12], [12300, 1960, 10]] as const).map(([x, y, deep]) => strip('x', x, seen(skin(x), [0, y], 0, 359.3), [0, y], deep, true)),
      strip('x', 9500, seen(skin(9500), [0, 2100], 70, 290), [0, 2100], 45),
      // Under the cockpit's floor, on both sides of the strut of the nose gear.
      ...[7400, 8000, 8600].flatMap((x) => both.map((s) => strip('x', x, Array.from({ length: 11 }, (_, i): P => [s * (115 + 25 * i), floor(x, 1860, s * (115 + 25 * i))]), [s * 200, 1900], 30))),
      ...both.flatMap((s) => {
        const w = s > 0 ? 'R' : 'L';
        return [...WING_RIBS.map(([z, y, x]) => rib(`wing${w}`, 'z', s * z, [x, y], 12, [54, 16])), ...FIN_RIBS.map(([y, z, x]) => rib(`fin${w}`, 'y', y, [x, s * z], 7, [18, 110]))];
      }),
      ...BEAMS.map(([z, x0, x1]) => beam(along(x0, x1, 330).map((x): V3 => [x, roof(x, z ? 2040 : 2020, z) - BEAM, z]))),
      ...[45, 135, 225, 315].map((a) => beam(along(a === 135 || a === 225 ? 9500 : 10250, 12300, 300).map((x): V3 => {
        const [u, v, h] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180), x > 11500 ? 1980 : 2100];
        const r = reach(skin(x), 0, h, u, v) - (x > 11500 ? 12 + (12300 - x) * 0.0175 : BEAM);
        return [x, h + v * r, u * r];
      }))),
      ...both.flatMap((s) => [beam(along(1790, 4720, 700).map((z) => { const [x, y] = rearSpar(z); return [x, y, s * z]; }), 5.5), beam(along(1790, 4650, 700).map((z): V3 => [4270 - 0.9065 * (z - 2050) - 24, 2087 - 0.0705 * (z - 2200), s * z])), beam(along(2080, 3225, 400).map((y) => { const [x, , z] = finSpar(y); return [x, y, s * z]; }))]),
      // Shelves with the bars that hold them.
      ...Object.values(SHELVES).map(([x0, x1, y, w]) => box(x0, x1, y - 8, y, -w, w)),
      ...both.flatMap((s) => [
        beam(along(KEEL.x0, KEEL.x1, 330).map((x): V3 => [x, floor(x, 2050, s * KEEL.z) + 17, s * KEEL.z])),
        box(DECK.x0, DECK.x1, DECK.y - 8, DECK.y, Math.min(s * DECK.z0, s * DECK.z1), Math.max(s * DECK.z0, s * DECK.z1)),
        // The shelf hangs on the wall of the bay.
        ...[5990, 6440].map((x) => box(x - 9, x + 9, DECK.y - 30, DECK.y - 6, s > 0 ? 285 : -700, s > 0 ? 700 : -285)),
      ]),
      ...KEEL.cross.map(([x, half]) => strip('x', x, Array.from({ length: 7 }, (_, i): P => [half * (i / 3 - 1), floor(x, 2050, half * (i / 3 - 1))]), [0, 2050], KEEL.top - OFF)),
      box(6793, 6807, 2446, 2484, -462, 462),
      ...both.flatMap((s) => [rod([9500, 1996, s * 305], [9500, 1996, s * (side(9500, 1996, s * 300) * s - 20)], 11, 6), rod([10250, 1996, s * 305], [10250, 1996, s * (side(10250, 1996, s * 300) * s - 20)], 11, 6)]),
      ...[4640, 5150, 5650, 6060].flatMap((x) => both.map((s) => box(x - 25, x + 25, 2441, 2464, s * 170 - 20, s * 170 + 20))),
      ...both.map((s) => box(6505, 6545, 2441, 2484, s * 170 - 20, s * 170 + 20)),
    ],
  };
}
