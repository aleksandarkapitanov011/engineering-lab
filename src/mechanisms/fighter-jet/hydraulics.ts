/** The jet's hydraulics: two circuits, right and left, each with its pump, reservoir, filters and pipes. Jet's frame, mm. */
import * as THREE from 'three';
import { DECK, KEEL, floor, roof, side } from './airframe';
import { PUMP_X, SHAFT_Y, engineFrame } from './engine';
import type { Piece } from './engineLooks';
import { rod, type V3 } from './engineShapes';
import { BAY_WALL } from './gear';
import { cut, reach } from './glb';
import { bottle, box, each, flip, hangers, line, shaped, sign, type Side } from './lines';
import { join, sleeve } from './wires';

/** Radii of the pressure pipe and of the wider one that brings the oil back. */
const [RP, RR] = [8, 11];
const shift = (list: V3[], [dx, dy, dz]: V3): V3[] => list.map(([x, y, z]) => [x + dx, y + dy, z + dz]);
/** Two pipes side by side: red with the pressure, bare steel with the oil on its way back. */
function twin(way: V3[], off: V3, held: number[] = [], ends: [boolean, boolean] = [true, true]): Piece {
  const back = shift(way, off);
  return join(line(way, RP, 'pressure', { held: hangers(way, held), ends }), line(back, RR, 'bolt', { held: hangers(back, held), ends }));
}

const RES = { x0: 1580, x1: 1970, y: 2085, z: 330, r: 78 };
export const reservoirs = (): Piece =>
  each((s) => {
    const { x0, x1, y, r } = RES;
    const z = s * RES.z;
    return {
      alu: [bottle([x0, y, z], [x1, y, z], r, 22)],
      steel: [...[1660, 1890].map((x) => rod([x - 11, y, z], [x + 11, y, z], r + 3, 22)), ...[1660, 1890].map((x) => rod([x, y - r, s * 255], [x, floor(x, 2050, s * 255) + KEEL.top - 3, s * 255], 10, 8)), ...[1660, 1890].map((x) => box(x - 11, x + 11, y - r - 2, y - r + 16, s * 245, s * 335))],
      brass: [rod([1775, y + r - 3, z], [1775, y + r + 14, z], 24, 14)],
      // The glass in which the level shows.
      white: [box(1730, 1820, y - 6, y + 6, s * (RES.z - r - 1), s * (RES.z - r + 14))],
    };
  });

/** Block with the valves; the filters hang in their bowls below it. */
const BLOCK = { x0: 2010, x1: 2120, y0: 2068, y1: 2128, z0: 268, z1: 392 };
export const filters = (): Piece =>
  each((s) => ({
    unit: [box(BLOCK.x0, BLOCK.x1, BLOCK.y0, BLOCK.y1, s * BLOCK.z0, s * BLOCK.z1)],
    alu: [2038, 2092].map((x) => shaped([x, BLOCK.y0, s * 300], [0, -1, 0], [[23, 0], [23, 54], [16, 66], [0.5, 68]], 14)),
    brass: [300, 360].map((z) => rod([2030, BLOCK.y1, s * z], [2030, BLOCK.y1 + 10, s * z], 11, 6)),
    steel: [rod([1968, 2085, s * RES.z], [BLOCK.x0, 2098, s * RES.z], 15, 12)],
  }));

/** From the reservoir to the pump on the gearbox and, with the pressure, to the valves. */
export const pumpPipes = (): Piece =>
  each((s, w) => {
    const f = engineFrame(w);
    const p = (z: number, up: number): V3 => new THREE.Vector3(PUMP_X, SHAFT_Y + up, z).applyMatrix4(f).toArray();
    const over: V3[] = flip(s, [[1530, 2158, 560], [1600, 2160, 480], [1800, 2160, 445], [1980, 2166, 420], [2050, 2172, 380]]);
    return join(
      line([p(1845, 51), p(1845, 105), ...flip(s, [[1465, 2166, 560], [1440, 2150, 430], [1450, 2100, 345], [1520, 2085, 330], [1580, 2085, 330]])], 13, 'bolt'),
      line([p(1905, 51), p(1905, 100), ...over, [2065, BLOCK.y1 + 40, s * 345], [2065, BLOCK.y1, s * 340]], RP, 'pressure'),
    );
  });

/** Forwards under the main loom, past the nose gear's bay, to the accumulator beside it. */
const TRUNK: V3[] = [[2120, 2100, 292], [2170, 2150, 290], [2220, 2240, 280], [2310, 2306, 266], [2450, 2322, 256], [2800, 2322, 254], [3450, 2324, 254], [4100, 2330, 248], [4430, 2334, 310], [4560, 2334, 362], [4720, 2334, 364], [5200, 2334, 366], [5500, 2334, 368], [5740, 2322, 400]];
const STORE = { x0: 5970, x1: 6330, y: 2075, z: 985, r: 58 };
export function trunk(w: Side): Piece {
  const s = sign(w);
  const way = flip(s, TRUNK);
  const last = way[way.length - 1];
  const wall = BAY_WALL.nose + 1;
  return join(
    line([...way, ...flip(s, [[5830, 2262, 560], [5880, 2190, 760], [5905, 2100, 940], [5930, 2076, 985], [5970, 2075, 985]])], RP, 'pressure', { held: hangers(way, [5, 6, 7]) }),
    line([...shift(way.slice(0, -1), [0, -2, s * 30]), [last[0] + 20, 2310, s * 425], [5850, 2240, s * 420], [5880, 2210, s * 370], [5880, 2210, s * wall]], RR, 'bolt', { held: hangers(shift(way, [0, -2, s * 30]), [5, 6, 7]) }),
  );
}
export const accumulators = (): Piece =>
  each((s) => {
    const { x0, x1, y, r } = STORE;
    const z = s * STORE.z;
    return {
      unit: [bottle([x0, y, z], [x1, y, z], r, 20)],
      brass: [rod([x1 - 3, y, z], [x1 + 26, y, z], 9, 8)],
      steel: [6050, 6250].flatMap((x) => [rod([x - 11, y, z], [x + 11, y, z], r + 3, 20), rod([x, y - r, z], [x, DECK.y - 2, z], 11, 8)]),
    };
  });

/** Out through the wing's root to the servos of the flap and the aileron. */
export function wingPipes(w: Side): Piece {
  const s = sign(w);
  const x = 2050;
  const y = 2092;
  const wall = side(x, y, s * 1300) * s;
  const root = 1720 - reach(cut(`wing${w}`, 'x', x), s * 1720, y, -s, 0);
  const wing: V3[] = [[1950, 2044, 1960], [1890, 2040, 2110], [1800, 2040, 2300], [1560, 2008, 3100], [1290, 1962, 3780]];
  return join(
    twin(flip(s, [[x, 2098, BLOCK.z1], [x, 2112, 470], [x, 2130, 700], [x, 2130, 1000], [x, 2118, 1300], [x, 2096, 1500], [x, y, wall]]), [44, 0, 0], [3]),
    twin(flip(s, [[x, y, root], [x, 2084, 1760], [2000, 2062, 1860], ...wing, [1172, 1950, 3860], [1172, 1950, 3948]]), [-30, 0, 0]),
    // Branches to the flap's servo.
    line(flip(s, [[1950, 2044, 1960], [1800, 2050, 1935], [1625, 2068, 1935], [1622, 2072, 2011]]), RP, 'pressure', { ends: [false, true] }),
    line(flip(s, [[1920, 2044, 1960], [1780, 2050, 1905], [1595, 2068, 1905], [1590, 2072, 2011]]), RR, 'bolt', { ends: [false, true] }),
  );
}

/** Over the engine to the stabiliser's servo and up the fin to the rudder's. */
export function tailPipes(w: Side): Piece {
  const s = sign(w);
  const way = flip(s, [[1590, 2046, 300], [1500, 2026, 296], [1250, 2022, 300], [850, 2022, 314], [700, 2024, 350], [500, 2060, 480], [390, 2092, 700], [380, 2094, 900], [340, 2060, 1160], [200, 1990, 1330], [60, 1962, 1385], [-60, 1955, 1410], [-200, 1955, 1415], [-330, 1968, 1412], [-345, 1985, 1456]]);
  const fin: V3[] = [[-60, 1955, 1410], [-105, 1944, 1520], [-135, 1942, 1606], [-155, 1972, 1641], [-168, 2082, 1653], [-200, 2180, 1661], [-480, 2450, 1688], [-780, 2700, 1711], [-930, 2810, 1722], [-945, 2867, 1728]];
  const back = shift(way, [0, 0, s * 26]);
  const up = shift(fin, [34, 0, 0]);
  const collar = (list: V3[], r: number): Piece => ({ cable: [sleeve([list[4][0], roof(list[4][0], 2060, s * list[4][2]) - 4, s * list[4][2]], [-0.3, 1, 0], r + 7, 18, 12)] });
  return join(
    line(way, RP, 'pressure', { held: hangers(way, [3, 9]) }),
    line([...back.slice(0, -2), [-300, 1968, s * 1438], [-312, 1985, s * 1456]], RR, 'bolt', { held: hangers(back, [3, 9]) }),
    line(flip(s, fin), RP, 'pressure', { ends: [false, true] }),
    line(flip(s, [[-34, 1955, 1436], ...up.slice(1)]), RP + 1, 'bolt', { ends: [false, true] }),
    collar(fin, RP), collar(up, RP + 1),
    // A branch to the front wall of the air brakes' wells.
    line(flip(s, [[850, 2022, 314], [780, 2016, 312], [400, 2012, 292], [-100, 2008, 268], [-600, 2004, 236], [-694, 2004, 234]]), 6, 'pressure', { ends: [false, true] }),
  );
}

/** Down between two tanks to the bay of the main gear: for its cylinder, its locks and the brake. */
export function gearPipes(w: Side): Piece {
  const s = sign(w);
  const wall = BAY_WALL.inner - 1;
  const way = (x: number, z: number, y: number): V3[] => flip(s, [[x, y, z], [x, 2322, z + 40], [x, 2300, 460], [x, 2262, 700], [x, 2170, 860], [x, 2030, 912], [x, 1890, 905], [x, 1852, 930], [x, 1850, wall]]);
  return join(line(way(3012, 254, 2323), RP, 'pressure', { ends: [false, true] }), line(way(3048, 284, 2321), RR, 'bolt', { ends: [false, true] }));
}
