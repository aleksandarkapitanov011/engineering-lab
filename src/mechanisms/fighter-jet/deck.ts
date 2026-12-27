/**
 * The cover behind the pilot's seat: a curved sheet with ventilation holes over the electronics, screwed to a frame, and
 * the bulkhead under its front edge. The source model has a smooth sheet here with the holes painted on. Jet's frame, mm.
 */
import * as THREE from 'three';
import type { Piece } from './engineLooks';
import { lerp, loft, solid, type P, type V3 } from './engineShapes';
import { shaped } from './lines';
import { join, track, tube } from './wires';

/** Its outline across the jet, [z, y] from the middle to the side: behind (the same up to BEND) and at the front. */
const BACK: P[] = [[0, 3112], [60, 3104], [118, 3083], [182, 3051], [241, 2994], [292, 2951], [311, 2934], [321, 2905]];
const FRONT: P[] = [[0, 3158], [55, 3152], [110, 3133], [170, 3104], [236, 3040], [309, 2948], [317, 2936], [324, 2905]];
const [X0, BEND, X1] = [7062, 7275.5, 7640];

/** The half outline as a smooth line with `n` equal steps along it. */
function even(half: P[], n: number): P[] {
  const all = [...half.slice(1).map(([z, y]) => new THREE.Vector3(-z, y, 0)).reverse(), ...half.map(([z, y]) => new THREE.Vector3(z, y, 0))];
  const curve = new THREE.CatmullRomCurve3(all, false, 'centripetal');
  curve.arcLengthDivisions = 600;
  return Array.from({ length: n + 1 }, (_, i): P => {
    const p = curve.getPointAt(0.5 + i / (2 * n));
    return [p.x, p.y];
  });
}
const N = 160;
const [back, front] = [even(BACK, N), even(FRONT, N)];
/** Length of the half outline (mm), the mean of behind and front: `v` counts along it. */
const HALF = [back, front].reduce((sum, l) => sum + l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0), 0) / 2;

/** Behind, its sides draw in to go under the rim of the skin: from here on backwards, over this length, by so much. */
const [TUCK_X, TUCK_LONG, TUCK] = [7250, 90, 17];
const tuck = (x: number, y: number): number => TUCK * Math.min(1, Math.max(0, (TUCK_X - x) / TUCK_LONG)) * Math.min(1, Math.max(0, (3040 - y) / 90));

/** The point at x, `v` mm along the outline from the middle (+: to the right), `up` mm above the sheet. */
export function onDeck(x: number, v: number, up = 0): V3 {
  const k = Math.max(0, (x - BEND) / (7694 - BEND));
  const f = Math.min(N - 1e-6, (Math.abs(v) / HALF) * N);
  const i = Math.floor(f);
  const p = [back, front].map((l): P => [lerp(l[i][0], l[i + 1][0], f - i), lerp(l[i][1], l[i + 1][1], f - i)]);
  const y = lerp(p[0][1], p[1][1], k);
  const z = lerp(p[0][0], p[1][0], k) - tuck(x, y);
  const [a, b] = [Math.max(0, i - 2), Math.min(N, i + 3)];
  const d = [lerp(back[b][0] - back[a][0], front[b][0] - front[a][0], k), lerp(back[b][1] - back[a][1], front[b][1] - front[a][1], k)];
  const l = Math.hypot(d[0], d[1]) || 1;
  // (In the very middle the outline is level.)
  const n = Math.abs(v) < 1e-6 ? [0, 1] : [-d[1] / l, d[0] / l];
  return [x, y + n[1] * up, Math.sign(v || 1) * (z + n[0] * up)];
}
const normal = (x: number, v: number): V3 => {
  const [a, b] = [onDeck(x, v, 0), onDeck(x, v, 10)];
  return new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize().toArray();
};

/** Side of a cell with one hole, the hole's radius, and the fields of holes: where they begin along x, and rows. */
const CELL = 26;
export const HOLE = 7;
const FIELD_X = 7312;
const ROWS = 10;
/** Columns of cells from the middle outwards: 0–3 and 5–11 have holes, a stiffener runs between them. */
const holed = (c: number): boolean => Math.abs(c) !== 4 && Math.abs(c) <= 11;
const LAST = 14;
/** The sheet's lower edge, just over the rim of the cockpit's box. */
const EDGE = 387;
export const HOLES = Array.from({ length: 23 }, (_, i) => i - 11).filter(holed).reduce((n, c) => n + (c % 2 ? ROWS - 1 : ROWS), 0);

/** The sheet: cells in columns, every second one shifted by half a cell. */
function sheet(fine: boolean): THREE.BufferGeometry {
  const pts: V3[] = [];
  const faces: number[][] = [];
  const quad = (x0: number, x1: number, v0: number, v1: number): void => {
    const i = pts.push(onDeck(x0, v0), onDeck(x1, v0), onDeck(x1, v1), onDeck(x0, v1)) - 4;
    faces.push([i, i + 2, i + 1], [i, i + 3, i + 2]);
  };
  const seg = fine ? 16 : 8;
  const cell = (x: number, v: number): void => {
    const start = pts.length;
    const deep = fine ? [[HOLE + 1.4, 0], [HOLE, -1.2], [HOLE, -5]] : [[HOLE, 0], [HOLE, -5]];
    for (let i = 0; i < seg; i++) {
      const a = (i * 2 * Math.PI) / seg;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const r = CELL / 2 / Math.max(Math.abs(c), Math.abs(s));
      pts.push(onDeck(x + r * c, v + r * s), ...deep.map(([q, h]) => onDeck(x + q * c, v + q * s, h)));
    }
    const m = deep.length + 1;
    for (let i = 0; i < seg; i++)
      for (let k = 0; k + 1 < m; k++) {
        const [a, b] = [start + i * m + k, start + ((i + 1) % seg) * m + k];
        faces.push([a, b + 1, b], [a, a + 1, b + 1]);
      }
  };
  const end = FIELD_X + ROWS * CELL;
  for (let c = -LAST; c <= LAST; c++) {
    const [v0, v1] = [c === -LAST ? -EDGE : (c - 0.5) * CELL, c === LAST ? EDGE : (c + 0.5) * CELL];
    quad(X0, TUCK_X - TUCK_LONG, v0, v1);
    quad(TUCK_X - TUCK_LONG, TUCK_X, v0, v1);
    quad(TUCK_X, BEND, v0, v1);
    quad(BEND, FIELD_X, v0, v1);
    quad(end, X1, v0, v1);
    if (!holed(c)) quad(FIELD_X, end, v0, v1);
    else {
      const odd = c % 2 !== 0;
      if (odd) {
        quad(FIELD_X, FIELD_X + CELL / 2, v0, v1);
        quad(end - CELL / 2, end, v0, v1);
      }
      for (let r = 0; r < ROWS - (odd ? 1 : 0); r++) cell(FIELD_X + (r + (odd ? 1 : 0.5)) * CELL, c * CELL);
    }
  }
  return solid(pts, faces);
}

/** A flat strip on the sheet from x0 to x1 and v0 to v1, between the heights h0 and h1, with cut-off upper edges. */
function strip(x0: number, x1: number, v0: number, v1: number, h0: number, h1: number, cut = 1): THREE.BufferGeometry {
  const n = Math.max(1, Math.ceil((v1 - v0) / 26));
  const loop = (v: number, h: number, c: number): V3[] => [onDeck(x0 + c, v, h0), onDeck(x1 - c, v, h0), onDeck(x1 - c, v, h - cut), onDeck(x1 - c - cut, v, h), onDeck(x0 + c + cut, v, h), onDeck(x0 + c, v, h - cut)];
  return loft([loop(v0, h1 - cut, cut), loop(v0 + cut, h1, 0), ...Array.from({ length: n - 1 }, (_, i) => loop(lerp(v0, v1, (i + 1) / n), h1, 0)), loop(v1 - cut, h1, 0), loop(v1, h1 - cut, cut)]);
}
/** A rounded stiffener along x. */
function bead(x0: number, x1: number, v: number, half: number, high: number): THREE.BufferGeometry {
  const at = (x: number, k: number): V3[] => [-1, -0.8, -0.45, 0, 0.45, 0.8, 1].map((u) => onDeck(x, v + u * half * lerp(0.55, 1, k), -1 + (high + 1) * k * Math.sqrt(1 - u * u)));
  return loft([at(x0, 0.05), at(x0 + 5, 0.7), at(x0 + 14, 1), ...(x0 < BEND && x1 > BEND ? [at(BEND, 1)] : []), at(x1 - 14, 1), at(x1 - 5, 0.7), at(x1, 0.05)]);
}
/** A quarter-turn fastener on a surface at the height `up`: its cup, its head, and the slot. */
function fastener(x: number, v: number, up: number, fine: boolean, turned: number): Piece {
  const [p, d] = [onDeck(x, v, up - 0.6), normal(x, v)];
  const seg = fine ? 18 : 8;
  const along = new THREE.Vector3(1, 0, 0);
  const frame = new THREE.Matrix4().makeBasis(along, new THREE.Vector3(...d), along.clone().cross(new THREE.Vector3(...d))).setPosition(...onDeck(x, v, up + 1.9));
  return {
    bolt: [shaped(p, d, [[0, 0], [8, 0], [8, 1.6], [7, 2.4], [0, 2.4]], seg)],
    ...(fine ? { hole: [new THREE.BoxGeometry(10.5, 0.8, 2).rotateY(turned).applyMatrix4(frame)] } : {}),
  };
}
/** A handle to lift the cover by: a bail on two feet, across the jet. */
function handle(v: number, fine: boolean): Piece {
  const x = 7617;
  const feet = [v - 42, v + 42];
  return {
    steel: [tube(track([onDeck(x, feet[0], 1), onDeck(x, feet[0], 13), onDeck(x, feet[0] + 7, 19), onDeck(x, v, 20), onDeck(x, feet[1] - 7, 19), onDeck(x, feet[1], 13), onDeck(x, feet[1], 1)]).curve, 3.4, fine ? 10 : 6)],
    bolt: feet.map((f) => shaped(onDeck(x, f, -0.5), normal(x, f), [[0, 0], [9, 0], [9, 2.5], [6, 4.5], [0, 4.5]], fine ? 16 : 8)),
  };
}

/** The bulkhead under the front edge, with two upright stiffeners towards the seat. */
function bulkhead(): Piece {
  const [x0, x1] = [X1 - 4, X1];
  const edge = Array.from({ length: 33 }, (_, i): P => {
    const [, y, z] = onDeck(X1, (i / 16 - 1) * EDGE);
    return [z, y];
  });
  const shape = new THREE.Shape([...edge, [324, 1884] as P, [-324, 1884] as P].map(([z, y]) => new THREE.Vector2(-z, y)));
  const plate = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, 0, 0);
  const rib = (z: number): THREE.BufferGeometry =>
    loft([[2140, 0.4], [2150, 1], [2850, 1], [2860, 0.4]].map(([y, k]): V3[] => [[x1 - 1, y, z - 24], [x1 + 7 * k, y, z - 14], [x1 + 7 * k, y, z + 14], [x1 - 1, y, z + 24]]));
  const flange = (y: number): THREE.BufferGeometry => loft([-300, 300].map((z): V3[] => [[x0 + 1, y, z], [x0 - 22, y, z], [x0 - 22, y + 4, z], [x0 - 4, y + 4, z], [x0 - 4, y + 26, z], [x0 + 1, y + 26, z]]));
  return { cabin: [plate, rib(-70), rib(70), ...[2120, 2400, 2680, 2900].map(flange)] };
}

export function rearDeck(fine: boolean): Piece {
  const end = FIELD_X + ROWS * CELL;
  const edge = EDGE;
  const field = 11.5 * CELL;
  // The frame round the fields, and the strips along the sides, where it is screwed down.
  const frame = [strip(FIELD_X - 30, FIELD_X - 6, -field - 30, field + 30, -1, 2.5), strip(end + 6, end + 30, -field - 30, field + 30, -1, 2.5)];
  const sides = [-1, 1].flatMap((s) => {
    const [a, b] = [s * (field + 6), s * (field + 30)].sort((p, q) => p - q);
    const [c, d] = [s * (edge - 26), s * edge].sort((p, q) => p - q);
    return [strip(FIELD_X - 6.5, end + 6.5, a, b, -1, 2.5), strip(TUCK_X, BEND, c, d, -1, 2.5), strip(BEND, X1 - 8, c, d, -1, 2.5)];
  });
  const screws: [number, number][] = [
    ...[FIELD_X - 18, end + 18].flatMap((x) => [-290, -193, -97, 0, 97, 193, 290].map((v): [number, number] => [x, v])),
    ...[-1, 1].flatMap((s) => [
      ...[0.18, 0.5, 0.82].map((k): [number, number] => [lerp(FIELD_X, end, k), s * (field + 18)]),
      ...[7300, 7384, 7468, 7552, 7618].map((x): [number, number] => [x, s * (edge - 13)]),
    ]),
  ];
  // A dark mesh lies under the holes in a shallow tray.
  const [m0, m1, half] = [FIELD_X - 4, end + 4, field + 4];
  const tray = Array.from({ length: 19 }, (_, i) => lerp(-half, half, i / 18)).map((v): V3[] => [onDeck(m0, v, -0.5), onDeck(m0, v, -16), onDeck(m1, v, -16), onDeck(m1, v, -0.5), onDeck(m1 - 2, v, -0.5), onDeck(m1 - 2, v, -13), onDeck(m0 + 2, v, -13), onDeck(m0 + 2, v, -0.5)]);
  const seal = tube(track(Array.from({ length: 25 }, (_, i) => onDeck(X1 - 3, (i / 12 - 1) * (edge - 4), 4))).curve, 5.5, fine ? 10 : 6);
  return join(
    { cabin: [sheet(fine), ...frame, ...sides, ...[-1, 1].flatMap((s) => [bead(FIELD_X - 2, end + 2, s * 4 * CELL, 8, 6), bead(X0 + 30, FIELD_X - 44, s * 4 * CELL, 11, 6)]), bead(X0 + 30, FIELD_X - 44, 0, 11, 6)], hole: [loft(tray)], cable: [seal] },
    ...screws.map(([x, v], i) => fastener(x, v, 2.5, fine, (i * 0.7) % Math.PI)),
    handle(-150, fine),
    handle(150, fine),
    bulkhead(),
  );
}
