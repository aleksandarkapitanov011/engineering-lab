/**
 * What gives a real engine of this class its look, after photographs of ones in museums (docs/fighter-jet.md): the fixed
 * nose cone on its four struts, the ribs of the casings, the fuel regulators with their bundles of pipes, the measuring
 * tubes, the hot-air pipe against ice, the nozzle's hydraulics and shroud, the side mounts. Engine frame, mm.
 */
import * as THREE from 'three';
import { merge } from '../../three/geom';
import { FRONT, GEN_X, SHAFT_Y, TOWER, fanTip } from '../fighter-jet/engine';
import type { Piece } from '../fighter-jet/engineLooks';
import { lerp, ring, rod, strut, turn, type P, type V3 } from '../fighter-jet/engineShapes';
import { arc, at, band, block, bolts, cyl, hoop, line, post, shares, shell } from './shapes';

const steps = (n: number, from = 0, to = 360): number[] => Array.from({ length: n }, (_, i) => from + (i * (to - from)) / n);
/** A point given at the top of the engine, turned to the angle a. */
const turned = (a: number, [x, y, z]: V3): V3 => {
  const w = (a * Math.PI) / 180;
  return [x * Math.cos(w) + y * Math.sin(w), y * Math.cos(w) - x * Math.sin(w), z];
};
/** A screwed-in union on a wall: hexagon, neck. */
const union = (from: V3, to: V3, r: number): THREE.BufferGeometry => rod(from, to, r, 6);

// ---------------------------------------------------------------------------------------------------- front frame

/** Front lip of the engine. */
export const LIP = 2900;
const STRUTS = [-135, -45, 45, 135];
export const inletFrame = (): Piece => ({
  steel: [
    // The smooth ring, its rounded lip and the flange to the fan's casing.
    shell([[365.6, FRONT + 0.2], [367, 2800], [367, 2888]], 6, -180, 180, 96),
    turn([[367, 2886], [365.5, 2893], [367.5, LIP], [374, LIP + 1], [380, 2895], [380, 2886]], 96),
    ring(372, 398, FRONT + 0.2, FRONT + 8, 96),
    at(strut(126, 368, 2742, 112, 27), STRUTS),
    // The hub, and the cone inside it that holds the front bearing.
    turn([[129, 2668], [129, 2806], [122, 2806], [122, 2668]], 64),
    turn([[78.2, 2660], [78.2, 2685], [84, 2685], [122.5, 2716], [122.5, 2708], [88, 2676], [88, 2660]], 64),
    ...STRUTS.map((a) => block(a, 376, 2742, 40, 10, 96)),
  ],
  bolt: [bolts(389, 2692, FRONT + 8, shares(32), 4.5), at(merge([2708, 2776].flatMap((z) => [-13, 13].map((x) => new THREE.CylinderGeometry(4, 4, 4, 6).translate(x, 383, z)))), STRUTS)],
  // A probe that feels the temperature of the air coming in.
  brass: [at(rod([0, 318, 2850], [0, 370, 2850], 5, 12), [165]), at(rod([0, 312, 2850], [0, 326, 2850], 9, 14), [165]), at(union([0, 372, 2850], [0, 388, 2850], 12), [165])],
});
export function noseCone(): Piece {
  const line = (d: number): P[] => Array.from({ length: 10 }, (_, i): P => [(129 - d) * Math.sin((i * Math.PI) / 18) ** 0.9, 2806.2 + (86 - d) * Math.cos((i * Math.PI) / 18)]);
  return {
    enamel: [turn([...line(0).reverse(), ...line(5)], 48)],
    bolt: [at(rod([0, 118, 2822], [0, 131, 2824], 3.6, 6), shares(12)), rod([0, 0, 2890], [0, 0, 2897], 9, 6)],
  };
}

// ------------------------------------------------------------------------------------------------- ribbed casings

/** A place on a casing that its ribs leave free: angle and half width in degrees, middle and half length along the engine. */
type Free = [a: number, da: number, z: number, dz: number];
const near = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);
/** What stands on the bypass casing. */
const FREE: Free[] = [
  // Oil tank, cooler, ignition unit.
  ...[1650, 1890].flatMap((z) => [48, 74].map((a): Free => [a, 5, z, 16])),
  ...[1560, 1740].flatMap((z) => [113, 128].map((a): Free => [a, 2.6, z, 12])),
  ...[1215, 1275].map((z): Free => [-55.5, 6, z, 10]),
  // Clips of the pipes and cables.
  [-4, 2.4, 1480, 9],
  [-75.6, 2.9, 1390, 9],
  [-76, 2.9, 1250, 9],
  ...[1960, 1660, 1200, 980].map((z): Free => [-83, 2.2, z, 8]),
  ...[1960, 1660].map((z): Free => [-64, 2, z, 8]),
  ...[1520, 1700, 1880].map((z): Free => [-106, 2.4, z, 9]),
  ...[1900, 1540, 1350, 1000].map((z): Free => [156.5, 8, z, 10]),
  [156.5, 8, 1985, 16],
  ...[980, 860].map((z): Free => [20, 11.5, z, 10]),
  // Feet of the two regulators.
  ...[1395, 1508].flatMap((z) => [-32, -12].map((a): Free => [a, 2.2, z, 13])),
  ...[1122, 1208].flatMap((z) => [11, 29].map((a): Free => [a, 2.2, z, 13])),
];
/** Ribs along the engine on a casing of radius r, between z0 and z1 of every bay: they keep a thin wall from buckling. */
export function ribs(r: number, bays: P[], a0: number, a1: number, free: Free[], pitch = 2.5): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = [];
  const n = Math.round((a1 - a0) / pitch);
  for (const a of shares(n, a0, a1))
    for (const [z0, z1] of bays) {
      let parts: P[] = [[z0, z1]];
      for (const [b, da, z, dz] of free) {
        if (near(a, b) > da + 0.6) continue;
        parts = parts.flatMap(([p, q]): P[] => (z - dz > p || z + dz < q ? [[p, q]] : ([[p, z + dz], [z - dz, q]] as P[]).filter(([u, v]) => u - v > 12)));
      }
      for (const [p, q] of parts) out.push(block(a, r + 1.8, (p + q) / 2, 5.5, 4.6, p - q));
    }
  return merge(out);
}
const BAYS: P[] = [[1944, 1726], [1714, 1606], [1594, 1466], [1454, 1236], [1224, 1106], [1094, 936], [924, 776]];
/** Ribs of one half of the bypass casing. `more`: ports and covers. */
export const bypassRibs = (up: boolean, more: Free[]): THREE.BufferGeometry => ribs(388, BAYS, up ? -86 : 94, up ? 86 : 266, [...FREE, ...more]);
export const BOSSES = shares(12);
export const burnerRibs = (): THREE.BufferGeometry =>
  ribs(388, [[742, 664], [624, 576], [544, 476]], -180, 180, [...[720, 690].flatMap((z) => BOSSES.map((a): Free => [a, 2, z, 12])), [-90, 6, 560, 40], [90, 6, 560, 40]]);

// ---------------------------------------------------------------------------------------- regulators and their pipes

/** A can standing on a block: flange, body, hexagonal cap with an adjusting screw. */
function stack(x: number, y: number, z: number, r: number, tall: number): Piece {
  const up = (r0: number, h0: number, h1: number, seg = 20): THREE.BufferGeometry => rod([x, y + h0, z], [x, y + h1, z], r0, seg);
  return { alu: [up(r + 5, 0, 6), up(r, 6, tall)], steel: [up(r * 0.8, tall, tall + 10, 6), up(4, tall + 10, tall + 22, 8)], bolt: steps(4, 45, 405).map((w) => rod([x + (r + 1.5) * Math.sin((w * Math.PI) / 180), y + 6, z + (r + 1.5) * Math.cos((w * Math.PI) / 180)], [x + (r + 1.5) * Math.sin((w * Math.PI) / 180), y + 10, z + (r + 1.5) * Math.cos((w * Math.PI) / 180)], 3, 6)) };
}
/** All shapes of some pieces in one, turned from the top of the engine to the angle a. */
function gather(a: number, ...list: Piece[]): Piece {
  const out: Piece = {};
  for (const p of list) for (const [look, geos] of Object.entries(p) as [keyof Piece, THREE.BufferGeometry[]][]) (out[look] ??= []).push(...geos.map((g) => g.rotateZ((-a * Math.PI) / 180)));
  return out;
}
/** A cast body with a lid, screws round the lid, and ribs on its sides. */
function cast(w: number, y0: number, y1: number, z0: number, z1: number): Piece {
  const [zm, long] = [(z0 + z1) / 2, z1 - z0];
  const rim = [...steps(4, -w / 2 + 14, w / 2 + 14).flatMap((x) => [z0 + 14, z1 - 14].map((z): P => [x, z])), ...[-1, 1].map((s): P => [s * (w / 2 - 14), zm])];
  return {
    alu: [
      new THREE.BoxGeometry(w - 8, y1 - y0, long - 8).translate(0, (y0 + y1) / 2, zm),
      new THREE.BoxGeometry(w, 9, long).translate(0, y1 - 14, zm),
      new THREE.BoxGeometry(w, 9, long).translate(0, y1 - 4, zm),
      ...steps(4, z0 + 22, z1 + 10).flatMap((z) => [-1, 1].map((s) => new THREE.BoxGeometry(5, y1 - y0 - 26, 6).translate(s * (w / 2 - 2.5), (y0 + y1) / 2 - 9, z))),
    ],
    bolt: rim.map(([x, z]) => new THREE.CylinderGeometry(4, 4, 5, 6).translate(x, y1 + 2.5, z)),
  };
}
const feet = (angles: number[], zs: number[], top: number): THREE.BufferGeometry[] => zs.flatMap((z) => angles.map((a) => post(a, 387.5, top, z, 8, 12)));

/** Where the main regulator stands. */
const MAIN = -22;
export const fuelRegulator = (): Piece =>
  gather(
    0,
    { alu: feet([-32, -12], [1395, 1508], 418) },
    gather(
      MAIN,
      cast(170, 408, 494, 1378, 1526),
      stack(-50, 494, 1490, 21, 46),
      stack(4, 494, 1490, 17, 34),
      stack(52, 494, 1488, 19, 58),
      stack(-46, 494, 1412, 16, 28),
      {
        alu: [rod([-46, 450, 1518], [-46, 450, 1546], 27, 24), rod([44, 446, 1518], [44, 446, 1540], 21, 24), rod([-40, 448, 1366], [-40, 448, 1386], 25, 24), rod([30, 446, 1368], [30, 446, 1386], 18, 24)],
        steel: [
          // The pilot's lever turns this shaft; stops limit how far.
          rod([80, 470, 1440], [92, 470, 1440], 30, 24),
          rod([90, 470, 1440], [100, 470, 1440], 8, 12),
          merge([rod([96, 470, 1440], [96, 536, 1462], 5, 8), rod([90, 536, 1462], [102, 536, 1462], 8, 12)]),
          rod([84, 494, 1412], [84, 512, 1412], 5, 8),
          rod([20, 490, 1412], [20, 520, 1412], 13, 20),
        ],
        brass: [union([44, 446, 1540], [44, 446, 1553], 12), union([-46, 450, 1546], [-46, 450, 1556], 15), rod([20, 520, 1412], [20, 528, 1412], 8, 6)],
        bolt: [at(rod([0, 23, 1543], [0, 23, 1548.5], 2.6, 6), shares(6)).translate(-46, 450, 0)],
      },
    ),
  );

const REHEAT = 20;
const LANES = steps(8, -56, 72);
export const reheatRegulator = (): Piece =>
  gather(
    0,
    { alu: feet([11, 29], [1122, 1208], 418) },
    gather(
      REHEAT,
      cast(156, 408, 480, 1084, 1246),
      stack(-42, 480, 1208, 20, 40),
      stack(12, 480, 1208, 15, 26),
      stack(48, 480, 1128, 18, 48),
      {
        // A piston that shares the fuel out among the pipes.
        alu: [rod([-44, 502, 1100], [-44, 502, 1172], 21, 24), new THREE.BoxGeometry(34, 10, 60).translate(-44, 482, 1136)],
        steel: [rod([-44, 502, 1090], [-44, 502, 1100], 24, 6), rod([-44, 502, 1172], [-44, 502, 1180], 17, 6)],
        brass: [union([-30, 445, 1238], [-30, 445, 1262], 14), ...LANES.map((x) => union([x, 424, 1068], [x, 424, 1090], 6.6))],
      },
    ),
  );
/** Eight pipes side by side, from the regulator to the three rings round the afterburner. */
export const reheatPipes = (): Piece => {
  const hoops = [720, 690, 645];
  return {
    bearing: [
      ...LANES.flatMap((x, i) => {
        const [px, py] = turned(REHEAT, [x, 424, 0]);
        const a = (Math.atan2(px, py) * 180) / Math.PI;
        const r = Math.hypot(px, py);
        const end = hoops[i < 3 ? 0 : i < 6 ? 1 : 2];
        return line([cyl(a, r, 1068), cyl(a, r - 2, 1040 - 7 * i), cyl(a, 411, 1000 - 7 * i), cyl(a, 410, 940), cyl(a, 410, 850), cyl(a, 410, end + 40), cyl(a, 410, end + 18), cyl(a, 404, end + 4)], 4.4, 22, false);
      }),
      ...[720, 690].map((z) => hoop(398.5, 4.6, z, 56)),
      ...[980, 860].map((z) => band(387.5, 413, z - 5, z + 5, 10, 30.5, 8)),
    ],
    brass: [720, 690].flatMap((z) => BOSSES.map((a) => post(a, 387.5, 396, z, 8, 6))),
  };
};

// ------------------------------------------------------------------------------------------------ smaller systems

/** Bands round a pipe at the given parts of its length. */
function cuffs(points: V3[], ts: number[], r: number, long = 9): THREE.BufferGeometry[] {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return ts.map((t) => {
    const [p, d] = [curve.getPointAt(t), curve.getTangentAt(t).multiplyScalar(long / 2)];
    return rod(p.clone().sub(d).toArray(), p.clone().add(d).toArray(), r, 14);
  });
}
const ICE: V3[] = [cyl(-77.8, 446, 1300), cyl(-86, 450, 1312), cyl(-97, 446, 1360), cyl(-105, 436, 1450), cyl(-106, 433, 1600), cyl(-106, 433, 2000), cyl(-107, 438, 2180), cyl(-110, 428, 2380), cyl(-114, 420, 2600), cyl(-124, 420, 2710), cyl(-134, 414, 2742), cyl(-135, 396, 2742)];
export const antiIcePipe = (): Piece => ({
  white: line(ICE, 13, 70, false),
  steel: [...cuffs(ICE, steps(17, 0.03, 1.0), 14), ...[1520, 1700, 1880].map((z) => block(-106, 406, z, 18, 37, 10)), post(-135, 380.5, 398, 2742, 20, 20)],
});

/** Four thin tubes round the front of the engine and the probes they come from. */
const PROBES: P[] = [[24, 2470], [70, 2590], [108, 2330], [200, 2590], [236, 2470], [262, 2330]];
export const sensors = (): Piece => {
  const base = (z: number): number => fanTip(z) + 12;
  return {
    bearing: [
      ...[2160, 2170, 2180, 2190].flatMap((z, i) => {
        const [a0, a1] = [-150 + 9 * i, 168 - 11 * i];
        return line([cyl(a0, 372, z), cyl(a0 + 0.4, 387, z), ...steps(24, a0 + 3, a1 - 3 + (a1 - a0 - 6) / 23).map((a) => cyl(a, 392, z)), cyl(a1 - 0.4, 387, z), cyl(a1, 372, z)], 3, 60, false);
      }),
      ...PROBES.flatMap(([a, z]) => line([cyl(a, base(z) + 18, z), cyl(a, base(z) + 27, z - 8), cyl(a, 397, z - 36), cyl(a, 396, 2240), cyl(a, 393.5, 2192)], 2.6, 12, false)),
    ],
    steel: [
      ...[2160, 2170, 2180, 2190].flatMap((z, i) => [-150 + 9 * i, 168 - 11 * i].map((a) => post(a, fanTip(z) + 11, 378, z, 6, 6))),
      ...steps(9, -112.5, 157.5).map((a) => block(a, 381, 2175, 9, 32, 42)),
      ...PROBES.map(([a, z]) => at(new THREE.CylinderGeometry(15, 15, 5, 6).translate(0, base(z) + 1.5, z), [a])),
    ],
    brass: PROBES.map(([a, z]) => post(a, base(z) + 3, base(z) + 20, z, 7, 6)),
  };
};

/** The centrifugal breather takes the oil out of the air that leaves the gearbox. */
export const breather = (): Piece => {
  const can = (profile: P[]): THREE.BufferGeometry => turn([[0, profile[0][1]], ...profile, [0, profile[profile.length - 1][1]]], 32).translate(GEN_X, SHAFT_Y, 0);
  const vent: V3[] = [[GEN_X, SHAFT_Y + 36, 2152], [GEN_X, SHAFT_Y + 90, 2152], [GEN_X - 4, SHAFT_Y + 132, 2142], [GEN_X - 10, SHAFT_Y + 143, 2100], [GEN_X - 14, SHAFT_Y + 143, 2030], [GEN_X - 14, SHAFT_Y + 143, 1930]];
  return {
    alu: [can([[46, 2113.2], [46, 2121], [38, 2125], [38, 2176], [24, 2188]]), rod([GEN_X, SHAFT_Y + 30, 2152], [GEN_X, SHAFT_Y + 50, 2152], 17, 20), ...steps(8, 2132, 2172).map((z) => ring(37, 41, z, z + 2.4, 28).translate(GEN_X, SHAFT_Y, 0))],
    burnt: line(vent, 12, 40, false),
    steel: [new THREE.BoxGeometry(20, 27, 12).translate(GEN_X - 14, 624.5, 2030), ...cuffs(vent, [0.985], 13.4), bolts(42, 2121, 2121, shares(8), 3).translate(GEN_X, SHAFT_Y, 0)],
  };
};

const FEEDS = [152, 155, 158, 161];
const JACKS = steps(8);
/** Oil under pressure for the nozzle's jacks: along the bottom of the engine, round two rings, a hose to each end of a jack. */
export const nozzleLines = (): Piece => ({
  bearing: [
    band(387.5, 416, 1974, 1996, 149.5, 163.5, 6),
    ...[1900, 1540, 1350, 1000].map((z) => band(387.5, 409, z - 5, z + 5, 150, 163, 6)),
    ...FEEDS.flatMap((a, i) =>
      line([cyl(a, 404, 1974), cyl(a, 404, 1900), cyl(a, 404, 1400), cyl(a, 404, 900), cyl(a, 405, 815), cyl(a, 418, 775), cyl(a, 418, 560), cyl(a, 418, 400), cyl(a, 414, 350), cyl(a, 402.5, i < 2 ? 311 : 296)], 3.8, 36, false),
    ),
    ...[290, 305].map((z) => hoop(400.5, 4.2, z, 56)),
    ...JACKS.flatMap((a) => {
      // (Beside the last jack runs a cable: its hose passes on the other side.)
      const d = a === 270 ? -1 : 1;
      return [
        ...line([cyl(a, 400, 287), cyl(a, 399, 261)], 3.4, 2, false),
        ...line([cyl(a + 1.2 * d, 403, 304), cyl(a + 1.2 * d, 414, 294), cyl(a + 1.2 * d, 417, 250), cyl(a + d, 417, 150), cyl(a + 0.4 * d, 415, 122), cyl(a, 408, 112)], 3.2, 14, false),
      ];
    }),
  ],
});
export const nozzleShroud = (): Piece => ({
  tint: [
    turn([[430, 416], [436, 416], [440, 300], [440, 82], [434.5, 82], [434.5, 300]], 96),
    ring(417.5, 436, 82, 88, 96),
    ...[410, 290, 180].map((z) => ring(z > 400 ? 434 : 438.5, z > 400 ? 440 : 443, z - 4, z + 4, 96)),
    ...shares(16).flatMap((a) => [block(a, 440, 235, 12, 4, 98), block(a, 409.5, 404, 6, 45, 14)]),
  ],
  bolt: [at(merge([396, 278, 192, 94].map((z) => new THREE.CylinderGeometry(3.2, 3.2, 3, 6).translate(0, z > 390 ? 438 : 441, z))), shares(48))],
});

/** The engine hangs in the airframe by pins at its sides: the front pair also passes the thrust on. */
export const mounts = (): Piece => ({
  steel: [
    ...[-90, 90].flatMap((a) => [
      block(a, 398.5, TOWER + 22, 80, 22, 84),
      post(a, 409, 472, TOWER + 22, 24, 28),
      post(a, 409, 420, TOWER + 22, 32, 28),
      block(a, 407, 560, 60, 14, 60),
      post(a, 413, 460, 560, 19, 24),
      post(a, 413, 422, 560, 26, 24),
    ]),
    ring(388.2, 402, 548, 572, 72),
    // The lower half of the rear ring is deeper, with holes to save weight.
    arc([[402, 552], [424, 552], [424, 568], [402, 568]], 168, 192, 8),
    ...[-90, 90].flatMap((a) => [post(a, 456, 468, TOWER + 22, 30, 6), post(a, 446, 456, 560, 24, 6)]),
    ...[-90, 90].flatMap((a) => [
    at(merge([-31, 31].flatMap((x) => [-32, 32].map((z) => new THREE.CylinderGeometry(6, 6, 8, 6).translate(x, 413, TOWER + 22 + z)))), [a]),
    at(merge([-23, 23].flatMap((x) => [-22, 22].map((z) => new THREE.CylinderGeometry(5, 5, 6, 6).translate(x, 417, 560 + z)))), [a]),
    ]),
  ],
});

// ----------------------------------------------------------------------------------------------------- flame holder

const vee: P[] = [[0, 612], [19, 575], [15.5, 573], [0, 602], [-15.5, 573], [-19, 575]];
/** A gutter of V-shaped section from one point (x, y) to another. */
function gutter([ax, ay]: P, [bx, by]: P): THREE.BufferGeometry {
  const l = Math.hypot(bx - ax, by - ay);
  const [ux, uy] = [(by - ay) / l, -(bx - ax) / l];
  const loop = (x: number, y: number): V3[] => vee.map(([d, z]): V3 => [x + d * ux, y + d * uy, z]);
  const [a, b] = [loop(ax, ay), loop(bx, by)];
  const pos: number[] = [];
  const n = vee.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    pos.push(...a[i], ...b[j], ...a[j], ...a[i], ...b[i], ...b[j]);
  }
  for (const [i, j, k] of [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]]) pos.push(...a[i], ...a[j], ...a[k], ...b[i], ...b[k], ...b[j]);
  // Outwards, whichever way the outline runs.
  let volume = 0;
  const [u, v, w] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < pos.length; i += 9) volume += u.fromArray(pos, i).dot(v.fromArray(pos, i + 3).cross(w.fromArray(pos, i + 6)));
  if (volume < 0) for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]];
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
export const ARMS = 12;
/** A star: twelve arms from the ring round the cone, each forking in two on its way out. */
export function flameholder(): Piece {
  const on = (a: number, r: number): P => [r * Math.sin((a * Math.PI) / 180), r * Math.cos((a * Math.PI) / 180)];
  const arms = shares(ARMS);
  const [r0, r1, r2] = [130, 246, 354];
  const runs: [P, P][] = arms.flatMap((a): [P, P][] => [[on(a, r0), on(a, r1)], [on(a, r1), on(a - 7.5, r2)], [on(a, r1), on(a + 7.5, r2)]]);
  const dots = runs.flatMap(([p, q]) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ux, uy] = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    return [0.28, 0.42, 0.56, 0.7, 0.84, 0.95].flatMap((t) => [-17.2, 17.2].map((d) => new THREE.CircleGeometry(1.5, 5).toNonIndexed().rotateX(Math.PI).translate(lerp(p[0], q[0], t) + d * ux, lerp(p[1], q[1], t) + d * uy, 573.2)));
  });
  return {
    enamel: [turn(vee.map(([d, z]): P => [r0 + d, z]), 64), ...runs.map(([p, q]) => gutter(p, q)), at(rod([0, r1, 570], [0, r1, 611], 19, 16), arms), at(rod([0, r1, 565], [0, r1, 571], 6, 6), arms)],
    hot: [at(rod([0, r1, 606], [0, 364, 668], 4, 8), arms)],
    hole: [merge(dots)],
  };
}
