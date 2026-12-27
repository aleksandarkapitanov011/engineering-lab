/** Air and gas: hot air from the engine and its cooling, oxygen, the auxiliary turbine, the fire bottles. Jet's frame, mm. */
import * as THREE from 'three';
import { cyl } from '../jet-engine/shapes';
import { DECK, KEEL, floor } from './airframe';
import { SHAFT_Y, engineFrame } from './engine';
import type { Piece } from './engineLooks';
import { rod, type P, type V3 } from './engineShapes';
import { cut, reach } from './glb';
import { bottle, box, each, flip, hangers, line, shaped } from './lines';
import { join, sleeve } from './wires';

const HOT = 24;
/** From the right engine's compressor, outside its gearbox and past the wheel bay, to the cooling unit. */
export function hotDuct(): Piece {
  const f = engineFrame('R');
  const a = new THREE.Vector3(...cyl(-42, 384, 1380)).applyMatrix4(f).toArray();
  const b = new THREE.Vector3(...cyl(-42, 450, 1380)).applyMatrix4(f).toArray();
  const way: V3[] = [a, b, [1200, 2010, 1200], [1500, 2075, 1190], [1760, 2075, 1170], [2060, 2050, 1100], [2240, 2050, 965], [2360, 2055, 934], [2580, 2066, 934], [2720, 2176, 934], [2800, 2188, 934], [3560, 2200, 934], [3620, 2240, 850], [3675, 2252, 750], [3750, 2248, 700], [4100, 2248, 694], [4540, 2246, 700], [4625, 2180, 790], [4700, 2080, 920], [4780, 2055, 934], [5000, 2055, 934], [5700, 2055, 930], [5840, 2075, 860], [5900, 2100, 740], [5980, 2100, 700]];
  return join(line(way, HOT, 'white', { seg: 10, held: hangers(way, [3, 10, 15, 16]) }), {
    // Bands that hold the insulation.
    steel: [[1360, 2050, 1196], ...[3300, 5100, 5600].map((x) => [x, x < 4500 ? 2190 : 2055, 934])].map(([x, y, z]) => rod([x - 6, y, z], [x + 6, y, z], HOT + 3, 12)),
    brass: [sleeve(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], HOT + 14, 12, 14)],
  });
}

/** The cooling unit: a heat exchanger, a small turbine that cools the air further, and a bottle that catches its water. */
export function coolingUnit(): Piece {
  const [y0, y1] = [1985, 2235];
  const wheel = (x: number, r: number): THREE.BufferGeometry => shaped([x - 34, 2110, 640], [1, 0, 0], [[25, 0], [r * 0.8, 4], [r, 20], [r, 48], [r * 0.8, 64], [25, 68]], 24);
  return {
    alu: [box(6000, 6240, y0, y1, 470, 830), wheel(6345, 88), wheel(6455, 74), rod([6240, 2110, 640], [6315, 2110, 640], 30, 14), rod([6485, 2110, 640], [6560, 2110, 640], 28, 14)],
    steel: [...Array.from({ length: 11 }, (_, i) => box(6018 + 20 * i, 6024 + 20 * i, y0 - 6, y1 + 8, 482, 818)), rod([6360, 2110, 640], [6440, 2110, 640], 26, 12), box(5980, 6000, 2040, 2160, 620, 780), ...[[6030, 520], [6030, 780], [6210, 520], [6210, 780], [6640, 640]].map(([x, z]) => rod([x, x > 6500 ? 2020 : y0, z], [x, DECK.y - 2, z], 12, 8))],
    unit: [bottle([6550, 2110, 640], [6730, 2110, 640], 92, 22)],
  };
}
/** Cold air: into the cockpit, and up to the electronics behind it. */
export function coldDucts(): Piece {
  const wall = 600 - reach(cut('cockpit', 'x', 7250), 600, 2150, -1, 0);
  return join(
    line([[6728, 2110, 640], [6800, 2110, 636], [6980, 2125, 580], [7150, 2145, 500], [7240, 2150, 420], [7250, 2150, wall]], 26, 'cold', { seg: 10 }),
    line([[6860, 2112, 622], [6880, 2190, 590], [6890, 2330, 500], [6895, 2490, 400], [6895, 2590, 340], [6895, 2610, 290], [6895, 2610, 226]], 18, 'cold', { ends: [false, true], seg: 9 }),
  );
}

/** Three bottles of oxygen in their rack, the valve that lowers the pressure, and the pipe to the pilot. */
const O2 = [440, 565, 690];
export function oxygenBottles(): Piece {
  const [y, r] = [2065, 52];
  return join(
    {
      oxygen: O2.map((z) => bottle([6080, y, -z], [6520, y, -z], r, 18)),
      steel: [6170, 6430].flatMap((x) => [box(x - 12, x + 12, y - r - 12, y - r - 2, -755, -375), ...O2.map((z) => rod([x - 9, y, -z], [x + 9, y, -z], r + 3, 18)), ...[-400, -730].map((z) => rod([x, y - r - 8, z], [x, DECK.y - 2, z], 10, 8))]),
      brass: O2.map((z) => rod([6517, y, -z], [6550, y, -z], 13, 8)),
      unit: [box(6600, 6670, 2030, 2100, -600, -530)],
      white: [rod([6635, 2100, -565], [6635, 2116, -565], 26, 16)],
    },
    ...O2.map((z) => line([[6548, y, -z], [6572, y, -z * 0.7 - 565 * 0.3], [6600, y, -565 + (565 - z) * 0.12]], 6, 'bolt', { ends: [false, false] })),
  );
}
export function oxygenPipe(): Piece {
  const wall = -600 + reach(cut('cockpit', 'x', 7250), -600, 2100, 1, 0);
  return line([[6670, 2065, -565], [6800, 2065, -560], [7000, 2080, -520], [7180, 2098, -450], [7250, 2100, -400], [7250, 2100, wall]], 8, 'oxygen');
}

/** A small gas turbine between the engines: it turns them to start and works on the ground without them. */
const APU: V3 = [1500, 2108, 0];
export function auxiliary(): Piece {
  const body = (profile: P[], seg = 26): THREE.BufferGeometry => shaped(APU, [1, 0, 0], profile, seg);
  const y = APU[1];
  return {
    hot: [body([[34, 0], [58, 6], [72, 40], [78, 90], [78, 96], [34, 96]])],
    casing: [body([[80, 96], [96, 104], [96, 210], [104, 216], [104, 232], [70, 236]])],
    alu: [body([[62, 236], [98, 250], [106, 280], [98, 308], [66, 322], [66, 330]])],
    unit: [body([[66, 330], [86, 334], [86, 420], [60, 432], [0.5, 432]]), box(1720, 1880, y + 78, y + 126, -42, 42)],
    steel: [...[1660, 1890].flatMap((x) => [-1, 1].map((s) => rod([x, y - 60, s * 60], [x, floor(x, 2050, s * 105) + KEEL.top - 3, s * 105], 9, 8))), ...Array.from({ length: 14 }, (_, i) => (i * 2 * Math.PI) / 14).map((a) => rod([1712, y + 99 * Math.cos(a), 99 * Math.sin(a)], [1738, y + 99 * Math.cos(a), 99 * Math.sin(a)], 5, 6))],
    brass: [rod([1660, y + 88, 28], [1660, y + 118, 38], 9, 8), rod([1660, y + 88, -28], [1660, y + 118, -38], 9, 8)],
    // The exhaust, down to a flap in the belly.
    burnt: [shaped([1502, y, 0], [-1, 0, 0], [[34, 0], [36, 50], [34, 90], [0.5, 92]], 18), shaped([1444, y - 6, 0], [0, -1, 0], [[33, 0], [38, 60], [46, y - 6 - floor(1444, 2020, 0) - 6], [0.5, y - 6 - floor(1444, 2020, 0) - 6]], 18)],
  };
}
/** Its air turns the starter in front of each engine's gearbox. */
export const starterPipes = (): Piece =>
  each((s, w) => {
    const f = engineFrame(w);
    const p = (z: number): V3 => new THREE.Vector3(0, SHAFT_Y, z).applyMatrix4(f).toArray();
    return line([[1779, 2108, s * 104], [1800, 2150, s * 150], [1840, 2200, s * 230], [1890, 2216, s * 330], [1950, 2212, s * 480], [1984, 2172, s * 650], [1980, 2080, s * 760], p(2322), p(2262)].map(([x, y, z]): V3 => [x, y, z]), 17, 'white', { seg: 9 });
  });

/** Two bottles of extinguishing gas between the engines. */
const FIRE = [960, 1130];
const FIRE_Y = 2090;
export const fireBottles = (): Piece => ({
  red: FIRE.map((x) => new THREE.SphereGeometry(74, 22, 14).translate(x, FIRE_Y, 0)),
  steel: FIRE.flatMap((x) => [rod([x, FIRE_Y - 38, 0], [x, FIRE_Y - 26, 0], 70, 26), ...[-1, 1].map((s) => rod([x, FIRE_Y - 48, s * 50], [x, floor(x, 2050, s * 70) + KEEL.top - 3, s * 70], 8, 8))]),
  brass: FIRE.map((x) => rod([x, FIRE_Y + 70, 0], [x, FIRE_Y + 98, 0], 13, 8)),
});
/** From each bottle over an engine: a pipe with holes along the top of its casing. */
export const firePipes = (): Piece =>
  each((s) => {
    const x = s > 0 ? FIRE[0] : FIRE[1];
    const way = flip(s, [[x, FIRE_Y, 73], [x, FIRE_Y + 4, 150], [x - 20, 2060, 260], [940, 2050, 400], [920, 2050, 640], [850, 2058, 802], [760, 2058, 850], [500, 2062, 858], [200, 2070, 862], [160, 2071, 863]]);
    return join(line(way, 9, 'bolt', { held: hangers(way, [5, 8]) }), { brass: [800, 700, 600, 420, 340].map((v) => sleeve([v, 2059 + (760 - v) * 0.018, s * (v > 760 ? 834 : 854)], [1, 0, 0], 14, 14, 8)) });
  });
