/** The jet's fuel system: tanks in the body and the wings, the pipes between them and to the engines. Jet's frame, mm. */
import * as THREE from 'three';
import { BEAM, KEEL, WING_RIBS, floor, roof } from './airframe';
import { SHAFT_Y, engineFrame } from './engine';
import type { Piece } from './engineLooks';
import { rod, type V3 } from './engineShapes';
import { BAY_WALL } from './gear';
import { cut, reach } from './glb';
import { box, each, flip, hangers, lid, line, shaped, sign, strap, tank, type Side, type TankShape } from './lines';
import { join } from './wires';

const steps = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// -------------------------------------------------------------------------------------------------------- the tanks

/** A tank across the body, above the engines' air ducts and down between them. `y`: at most this high. */
const CORE = 285;
const WIDE = [150, CORE, 302, 480, 690, 860, 880];
/** Beside the bay where the main wheel lies when it is folded, the front one is narrower. */
const NARROW = [150, CORE, 302, 400, 480, 552, 572];
const bodyTank = (x0: number, x1: number, y: number, wide = WIDE): TankShape => ({
  stations: steps(x0, x1, 4),
  across: () => [...wide.map((z) => -z).reverse(), 0, ...wide],
  top: (x, z) => Math.min(y, roof(x, 2120, z) - 76),
  bottom: (x, z) => (Math.abs(z) > CORE ? 1972 : floor(x, 2050, z) + 36),
  at: (x, z, v) => [x, v, z],
  edge: 18,
});
export const TANKS = { tank1: [3790, 4440, 2270], tank2: [3090, 3550, 2270], tank3: [2330, 2830, 2245] } as const;
export function bodyTankPiece(id: keyof typeof TANKS): Piece {
  const [x0, x1, y] = TANKS[id];
  const t = bodyTank(x0, x1, y, id === 'tank1' ? NARROW : WIDE);
  const m = (x0 + x1) / 2;
  // It lies on the beams along the belly.
  const foot = (x: number, z: number): THREE.BufferGeometry => box(x - 25, x + 25, floor(x, 2050, z) + KEEL.top - 4, t.bottom(x, z) + 8, z - 14, z + 14);
  return join(
    { fuel: [tank(t)], steel: [...[x0 + 130, x1 - 130].map((x) => strap(t, x)), ...[x0 + 130, x1 - 130].flatMap((x) => [foot(x, -KEEL.z), foot(x, KEEL.z)])] },
    lid([m, t.top(m, 0), 0], 62),
  );
}

/** Beside the bay of the nose gear, on both sides. */
const FRONT = { x0: 4850, x1: 5700, z0: 345, z1: 880, y0: 1945 };
export function frontTank(w: Side): Piece {
  const s = sign(w);
  const t: TankShape = {
    stations: steps(FRONT.x0, FRONT.x1, 4),
    across: () => [FRONT.z0, FRONT.z0 + 20, 480, 620, 750, FRONT.z1 - 20, FRONT.z1],
    top: (x, z) => Math.min(2280, roof(x, 2120, s * z) - 74),
    bottom: () => FRONT.y0,
    at: (x, z, v) => [x, v, s * z],
    edge: 20,
  };
  return join({ fuel: [tank(t)], steel: [4990, 5560].flatMap((x) => [strap(t, x), ...[2010, 2200].map((y) => rod([x, y, s * (FRONT.z0 + 2)], [x, y, s * (BAY_WALL.nose + 1)], 14, 8))]) }, lid([5275, t.top(5275, 610), s * 610], 55));
}

/** The cells of a wing, between its ribs and in front of its wires; they follow the skin. */
const CELLS: [number, number][] = [[1760, 2268], [2720, 3068], [3132, 3866]];
const cellX = (z: number): [number, number] => [2230 - 0.1256 * (z - 1760), 4270 - 0.9065 * (z - 2050) - 165];
const wingAt = (w: Side, x: number, z: number, y = 2203 - 0.058 * z): [number, number] => {
  const lines = cut(`wing${w}`, 'z', sign(w) * z);
  return [y + reach(lines, x, y, 0, 1), y - reach(lines, x, y, 0, -1)];
};
export function wingTank(w: Side): Piece {
  const s = sign(w);
  const shapes = CELLS.map(([z0, z1]): TankShape => ({
    stations: steps(z0, z1, 2),
    across: (z) => steps(...cellX(z), 5),
    top: (z, x) => wingAt(w, x, z)[0] - 14,
    bottom: (z, x) => wingAt(w, x, z)[1] + 14,
    at: (z, x, v) => [x, v, s * z],
    edge: 12,
  }));
  /** Halfway between the skins, `up` higher. */
  const mid = (x: number, z: number, up = 0): V3 => {
    const [a, b] = wingAt(w, x, z);
    return [x, (a + b) / 2 + up, s * z];
  };
  // Pins that hold the cells to the ribs beside them.
  const pin = (x: number, z: number, rib: number): THREE.BufferGeometry[] => {
    const [a, b] = wingAt(w, x, rib);
    return [a - 22, b + 22].map((y) => rod([x, y, s * z], [x, y, s * rib], 5, 6));
  };
  return join(
    { fuel: shapes.map(tank), steel: shapes.flatMap((t) => strap(t, t.stations[1], 22)) },
    { steel: [...[2600, 3500].flatMap((x) => pin(x, 2262, 2297)), ...[2300, 2950].flatMap((x) => [...pin(x, 3062, 3097), ...pin(x, 3138, 3103)])] },
    line([mid(3350, 2268, 24), mid(3345, 2400, 24), mid(3330, 2590, 24), mid(3320, 2720, 24)], 11, 'fuel'),
    line([mid(2700, 3068), mid(2700, WING_RIBS[1][0]), mid(2700, 3132)], 14, 'fuel', { ends: [false, false] }),
  );
}

// -------------------------------------------------------------------------------------------------------- the pipes

/** The pipe from the wing passes between the wheel bay and the end of the rear tank. */
const CROSS = 2342;
/** From tank to tank, and from the wings into the rear one. */
export function transferPipes(): Piece {
  return each((s, w) => {
    const root = cut(`wing${w}`, 'x', CROSS);
    const [a, b] = wingAt(w, CROSS, 1760);
    const y = (a + b) / 2;
    const wall = reach(cut('fuselage', 'x', CROSS), s * 1300, 2110, s, 0) + 1300;
    const inside = 1750 - reach(root, s * 1750, y, -s, 0);
    return join(
      line(flip(s, [[2830, 2110, 150], [2960, 2110, 150], [3090, 2110, 150]]), 22, 'fuel'),
      line(flip(s, [[3550, 2110, 420], [3670, 2110, 420], [3790, 2110, 420]]), 22, 'fuel', { ends: [false, false] }),
      line(flip(s, [[4440, 2090, 480], [4640, 2085, 510], [4850, 2080, 540]]), 22, 'fuel'),
      // Through the wing's root and behind the wheel bay.
      line([[CROSS, y, s * 1760], [CROSS, y, s * inside]], 15, 'fuel', { ends: [true, true] }),
      line(flip(s, [[CROSS, 2112, wall], [CROSS, 2118, 1600], [CROSS, 2140, 1430], [CROSS, 2172, 1200], [CROSS, 2172, 1000], [2352, 2160, 945], [2380, 2132, 905], [2390, 2120, 880]]), 15, 'fuel', { held: [[4, [CROSS, roof(CROSS, 2172, s * 1000) - BEAM, s * 1000]]] }),
    );
  });
}

/** From the rear tank to the fuel pump on each engine's gearbox, with the valve that shuts it off in a fire. */
const FEED: V3[] = [[2330, 2070, 495], [2240, 2070, 495], [2100, 2072, 495], [1900, 2076, 495], [1650, 2082, 495], [1500, 2088, 497], [1420, 2130, 545], [1350, 2165, 690]];
export function feedPipes(): Piece {
  return each((s, w) => {
    const f = engineFrame(w);
    const p = (v: V3): V3 => new THREE.Vector3(...v).applyMatrix4(f).toArray();
    const way = flip(s, FEED);
    return join(line([...way, p([8, SHAFT_Y + 115, 1716]), p([8, SHAFT_Y + 56, 1716])], 18, 'fuel', { held: hangers(way, [5]) }), {
      unit: [box(1790, 1890, 2046, 2108, s * 463, s * 527)],
      alu: [rod([1840, 2106, s * 495], [1840, 2165, s * 495], 23, 14)],
      steel: [1782, 1898].map((x) => rod([x - 7, 2079, s * 495], [x + 7, 2079, s * 495], 34, 12)),
    });
  });
}

/** The mouth under the left wing's root through which all tanks are filled, and its pipe. */
export function refuelPort(): Piece {
  const x = 5275;
  const y = 2040;
  const wall = -900 - reach(cut('fuselage', 'x', x), -900, y, -1, 0);
  return join(line([[x, y, -FRONT.z1], [x, y, -1000], [x, y, wall + 60]], 30, 'fuel', { seg: 10 }), {
    alu: [shaped([x, y, wall + 62], [0, 0, -1], [[34, 0], [50, 6], [50, 40], [42, 44], [42, 14], [0.5, 14]], 20)],
    brass: [rod([x, y, wall + 48], [x, y, wall + 30], 12, 10)],
  });
}
