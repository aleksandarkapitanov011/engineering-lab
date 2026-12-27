/**
 * The engine's electrical system: looms of separate wires with plugs, clips and ties, the boxes they join, the sensors
 * and the valves. Engine frame, mm; places on the engine are given as [angle, radius, z].
 */
import * as THREE from 'three';
import { GEN_X, SHAFT_Y, fanTip } from '../fighter-jet/engine';
import type { Look, Piece } from '../fighter-jet/engineLooks';
import { lerp, pipe, ring, rod, type P, type V3 } from '../fighter-jet/engineShapes';
import { STROKE } from './nozzle';
import { arc, at, band, block, cyl, hoop, post } from './shapes';

type Spot = [a: number, r: number, z: number];
/** What the makers below give back: shapes by look. */
export const join = (...list: Piece[]): Piece => {
  const out: Piece = {};
  for (const p of list) for (const [k, g] of Object.entries(p) as [Look, THREE.BufferGeometry[]][]) (out[k] ??= []).push(...g);
  return out;
};
const UP = new THREE.Vector3(0, 1, 0);
const vec = (p: V3): THREE.Vector3 => new THREE.Vector3(...p);
export const plus = (p: V3, d: V3, k: number): V3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
/** Outwards from the axis at an angle. */
const out = (a: number): V3 => cyl(a, 1, 0);
const BACK: V3 = [0, 0, -1];
const AHEAD: V3 = [0, 0, 1];

/** Spots on the engine as points, with more of them where the way goes round the engine. */
function way(spots: (Spot | V3)[], points = false): V3[] {
  if (points) return spots as V3[];
  const list: V3[] = [cyl(...(spots[0] as Spot))];
  for (let i = 1; i < spots.length; i++) {
    const [p, q] = [spots[i - 1], spots[i]];
    const n = Math.ceil(Math.abs(q[0] - p[0]) / 11);
    for (let k = 1; k <= Math.max(1, n); k++) {
      const t = k / Math.max(1, n);
      list.push(cyl(lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)));
    }
  }
  return list;
}
const curveOf = (points: V3[]): THREE.CatmullRomCurve3 => new THREE.CatmullRomCurve3(points.map(vec), false, 'centripetal');
/** One wire. */
function wire(points: V3[], r = 3, pace = 24): THREE.BufferGeometry {
  const c = curveOf(points);
  return new THREE.TubeGeometry(c, Math.max(6, Math.round(c.getLength() / pace)), r, 6);
}
const HEX: P[] = [[0, 0], ...Array.from({ length: 6 }, (_, i): P => [Math.sin((i * Math.PI) / 3), Math.cos((i * Math.PI) / 3)])];
interface Loom {
  way: V3[];
  /** One look for every wire. */
  looks: Look[];
  r: number;
  /** Where the wires lie side by side (1) and not in a round bundle (0). */
  flat?: (p: THREE.Vector3) => number;
  ties?: number;
}
/** Outer radius of a round bundle. */
const girth = (n: number, r: number): number => (n > 4 ? 3.08 : n > 2 ? 2.2 : 2) * r;
/** Wires that run together, tied every few centimetres. */
function loom({ way: points, looks, r, flat = () => 0, ties = 110 }: Loom): Piece {
  const c = curveOf(points);
  const long = c.getLength();
  const n = Math.max(8, Math.round(long / 26));
  const lines: V3[][] = looks.map(() => []);
  const white: THREE.BufferGeometry[] = [];
  const count = looks.length;
  const offset = (i: number, f: number): P => {
    const round = count > 4 ? HEX[i % 7].map((v) => v * 2.05 * r) : [1.15 * r * Math.sin(((i + 0.5) * 2 * Math.PI) / count), 1.15 * r * Math.cos(((i + 0.5) * 2 * Math.PI) / count)];
    return [lerp(round[0], (i - (count - 1) / 2) * 2.1 * r, f), lerp(round[1], 0, f)];
  };
  const frame = (t: number): [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] => {
    const [p, d] = [c.getPointAt(t), c.getTangentAt(t)];
    const up = new THREE.Vector3(p.x, p.y, 0).normalize();
    up.addScaledVector(d, -up.dot(d)).normalize();
    return [p, d, up, new THREE.Vector3().crossVectors(d, up)];
  };
  for (let k = 0; k <= n; k++) {
    const [p, , up, side] = frame(k / n);
    const f = flat(p);
    looks.forEach((_, i) => {
      const [u, v] = offset(i, f);
      lines[i].push(p.clone().addScaledVector(side, u).addScaledVector(up, v).toArray());
    });
  }
  for (let s = ties * 0.6; s < long - 30; s += ties) {
    const [p, d] = frame(s / long);
    if (flat(p) > 0.02) continue;
    white.push(new THREE.CylinderGeometry(girth(count, r) + 0.5, girth(count, r) + 0.5, 5, 9).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)).translate(...p.toArray()));
  }
  const piece: Piece = { white };
  looks.forEach((look, i) => (piece[look] ??= []).push(pipe(lines[i], r, n, 6)));
  return piece;
}

/** A plug in its socket, standing on a face at p and pointing along d: flange with screws, shell, coupling ring, boot. */
const PLUG = 36;
function plug(p: V3, d: V3, s = 1, flange = true): Piece {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, vec(d).normalize());
  const put = (g: THREE.BufferGeometry, h: number): THREE.BufferGeometry => g.translate(0, h * s, 0).applyQuaternion(q).translate(...p);
  const tube = (a: number, b: number, h0: number, h1: number, seg: number): THREE.BufferGeometry => put(new THREE.CylinderGeometry(b * s, a * s, (h1 - h0) * s, seg), (h0 + h1) / 2);
  return {
    steel: flange ? [put(new THREE.BoxGeometry(27 * s, 4 * s, 27 * s), 1.5), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => put(new THREE.CylinderGeometry(2 * s, 2 * s, 2.4 * s, 5).translate(x * 10 * s, 0, z * 10 * s), 4.4)))] : [],
    brass: [tube(9.5, 9.5, -1, 11, 14), tube(12.6, 12.6, 9, 14, 14), tube(11.4, 11.4, 14, 16, 14), tube(12.6, 12.6, 16, 21, 14)],
    cable: [tube(10, 5.2, 21, 30, 10), tube(5.2, 4.4, 30, PLUG, 10)],
  };
}
/** Where the wire leaves the plug. */
const tail = (p: V3, d: V3, s = 1): V3 => plus(p, d, (PLUG - 5) * s);
/** The first two points of a wire that leaves a plug. */
const leave = (p: V3, d: V3, s = 1): V3[] => [tail(p, d, s), plus(p, d, (PLUG + 9) * s)];
/** A cushioned clip on a stand: holds wires of the girth g that run along the engine (or round it). */
function clip([a, r, z]: Spot, g: number, base: number, round = false): Piece {
  const collar = new THREE.CylinderGeometry(g + 2, g + 2, 11, 12);
  if (round) collar.rotateZ(Math.PI / 2);
  else collar.rotateX(Math.PI / 2);
  const [w, l] = round ? [11, 20] : [20, 11];
  return {
    steel: [at(collar.translate(0, r, z), [a]), block(a, base + 1.5, z, w, 3, l), block(a, (base + r - g) / 2, z, 8, r - g - base, 8)],
    cable: [at(new THREE.CylinderGeometry(g + 1, g + 1, 15, 10).rotateX(round ? 0 : Math.PI / 2).rotateZ(round ? Math.PI / 2 : 0).translate(0, r, z), [a])],
  };
}
/** The moulded sleeve where a wire leaves its bundle, which runs along the engine there (or round it). */
const boot = ([a, r, z]: Spot, g: number, round = false): THREE.BufferGeometry =>
  at(new THREE.CylinderGeometry(g + 1.6, g + 1.6, 30, 10).rotateX(round ? 0 : Math.PI / 2).rotateZ(round ? Math.PI / 2 : 0).translate(0, r, z), [a]);
/** A curved box on the engine: body, lid with screws, ribs on the lid. */
function box(a0: number, a1: number, r0: number, r1: number, z0: number, z1: number, base: number, ribs = 0): Piece {
  const [am, zm] = [(a0 + a1) / 2, (z0 + z1) / 2];
  const edge = (10 / r1) * (180 / Math.PI);
  const rim: P[] = [...[z0 + 9, z1 - 9].flatMap((z) => [a0 + edge, am, a1 - edge].map((a): P => [a, z])), ...[a0 + edge, a1 - edge].map((a): P => [a, zm])];
  const seg = Math.max(4, Math.round((a1 - a0) / 3));
  return {
    unit: [
      arc([[r0, z0 + 3], [r0, z1 - 3], [r1 - 5, z1 - 3], [r1 - 5, z0 + 3]], a0 + 0.4, a1 - 0.4, seg),
      arc([[r1 - 6, z0], [r1 - 6, z1], [r1, z1], [r1, z0]], a0, a1, seg),
      ...Array.from({ length: ribs }, (_, i) => band(r1 - 0.5, r1 + 4, z0 + 26, z1 - 26, lerp(a0 + 4, a1 - 5, i / Math.max(1, ribs - 1)), lerp(a0 + 4, a1 - 5, i / Math.max(1, ribs - 1)) + 0.9, 1)),
    ],
    steel: [
      ...rim.map(([a, z]) => post(a, r1 - 1, r1 + 2.4, z, 3.2, 6)),
      // Feet on rubber blocks.
      ...[a0 + 4, a1 - 4].flatMap((a) => [z0 + 20, z1 - 20].map((z) => block(a, base + 2, z, 24, 4, 24))),
    ],
    cable: [a0 + 4, a1 - 4].flatMap((a) => [z0 + 20, z1 - 20].map((z) => post(a, base + 3, r0 + 1, z, 8, 10))),
  };
}

// ------------------------------------------------------------------------------------------------ boxes and panels

/** Outer face of the fan's casing. */
const shellR = (z: number): number => fanTip(z) + 12;
const skin = (z: number): number => shellR(z) + 0.4;
const RIBS = 391.8;

const MONITOR = { a: [30, 62] as P, z: [2270, 2500] as P, r: [398, 436] as P };
export const engineMonitor = (): Piece => {
  const { a, z, r } = MONITOR;
  return join(box(a[0], a[1], r[0], r[1], z[0], z[1], skin(z[1]), 9), { white: [band(r[1] - 0.4, r[1] + 0.5, 2476, 2489, 41, 51, 3)] });
};
const JUNCTION = { a: [48, 70] as P, z: [1180, 1400] as P, r: [401, 432] as P };
export const junctionBox = (): Piece => {
  const { a, z, r } = JUNCTION;
  return join(box(a[0], a[1], r[0], r[1], z[0], z[1], RIBS), {
    white: [band(r[1] - 0.4, r[1] + 0.5, 1270, 1310, 56, 62, 2)],
    // The lid's hinges.
    steel: [1230, 1290, 1350].map((q) => at(rod([0, r[1] - 3, q - 14], [0, r[1] - 3, q + 14], 4, 8), [a[1] + 0.2])),
  });
};

const STUDS = [1672, 1720, 1768];
const BLOCK_A = -46;
export const terminalBlock = (): Piece => ({
  unit: [arc([[400, 1644], [400, 1796], [412, 1796], [412, 1644]], BLOCK_A - 7, BLOCK_A + 7, 5), ...[1648, 1696, 1744, 1792].map((z) => band(411, 436, z - 3, z + 3, BLOCK_A - 6.4, BLOCK_A + 6.4, 4))],
  steel: [...[-5, 5].flatMap((d) => [1660, 1780].map((z) => block(BLOCK_A + d, 396.4, z, 18, 9, 18))), ...STUDS.map((z) => post(BLOCK_A, 411, 436, z, 4, 8))],
  brass: STUDS.flatMap((z) => [block(BLOCK_A, 414, z, 66, 5, 24), post(BLOCK_A, 424, 431, z, 9, 6)]),
});

const PANEL = { a: [-34, -4] as P, z: [2300, 2440] as P, r: [394, 414] as P };
/** Sockets for the aircraft's own cables, closed with caps: angle, z, size. */
const SOCKETS: [number, number, number][] = [[-28.5, 2342, 1.6], [-19, 2342, 1.6], [-9.5, 2342, 1.6], [-28.5, 2404, 1.15], [-19, 2404, 1.15], [-9.5, 2404, 1.15]];
export const aircraftPanel = (): Piece => {
  const { a, z, r } = PANEL;
  return join(box(a[0], a[1], r[0], r[1], z[0], z[1], skin(z[1])), {
    steel: SOCKETS.map(([b, q, s]) => block(b, r[1] + 1.5, q, 30 * s, 4, 30 * s)),
    brass: SOCKETS.map(([b, q, s]) => post(b, r[1] + 3, r[1] + 15, q, 10 * s, 16)),
    // Red caps: off only when the engine is in the aircraft.
    sleeve: SOCKETS.flatMap(([b, q, s]) => [post(b, r[1] + 11, r[1] + 26, q, 12.4 * s, 16), block(b, r[1] + 28, q, 18 * s, 5, 4)]),
  });
};

// ---------------------------------------------------------------------------------------------- sensors and valves

/** A sensor screwed into a wall: hexagon, body. */
const probe = (a: number, r0: number, r1: number, z: number, s = 1): Piece => ({ steel: [post(a, r0, r0 + 9 * s, z, 13 * s, 6), post(a, r0 + 8 * s, r1, z, 9 * s, 14)] });

const SPEED: Spot[] = [[140, 387.5, 2085], [-140, 387.5, 2085]];
export const speedSensors = (): Piece => join(...SPEED.map(([a, r, z]) => probe(a, r, r + 24, z, 1.1)));
const SHAKE: Spot[] = [[118, 369, 2440], [100, 392, 985]];
export const shakeSensors = (): Piece => ({
  steel: SHAKE.flatMap(([a, r, z]) => [block(a, r + 5, z, 46, 10, 30), post(a, r + 9, r + 28, z, 12, 6), ...[-1, 1].map((s) => at(new THREE.CylinderGeometry(4, 4, 5, 6).translate(s * 18, r + 12, z), [a]))]),
});

const EGT_Z = 838;
const EGT_OUT = 100;
export const gasThermometers = (): Piece => {
  const spots = Array.from({ length: 10 }, (_, i) => i * 36 + 10);
  return {
    steel: [...spots.flatMap((a) => [post(a, 272, 312, EGT_Z, 4, 8), post(a, 307, 314, EGT_Z, 9, 6), post(a, 313, 326, EGT_Z, 6, 10)]), post(EGT_OUT, 331, 392, EGT_Z, 5, 10), post(EGT_OUT, 387.5, 397, EGT_Z, 14, 6)],
    bearing: [hoop(329, 4, EGT_Z, 64)],
    white: spots.map((a) => block(a, 329, EGT_Z, 16, 10, 10)),
  };
};
const FLAME: Spot = [-120, 387.5, 606];
export const flameDetector = (): Piece => {
  const [a, r, z] = FLAME;
  return join(probe(a, r, r + 30, z, 1.2), { unit: [post(a, r + 28, r + 58, z, 17, 18)], white: [post(a, r + 40, r + 46, z, 17.4, 18)] });
};

const VALVES = [1408, 1450, 1492];
const VALVE_A = -124;
export const solenoids = (): Piece => ({
  alu: [block(VALVE_A, 402, 1450, 62, 21, 140)],
  unit: VALVES.map((z) => post(VALVE_A, 414, 456, z, 17, 20)),
  steel: [...VALVES.flatMap((z) => [post(VALVE_A, 412, 416, z, 20, 6), post(VALVE_A, 456, 460, z, 9, 6)]), ...[-1, 1].flatMap((s) => [1390, 1510].map((z) => at(new THREE.CylinderGeometry(4, 4, 5, 6).translate(s * 25, 414.5, z), [VALVE_A])))],
  brass: VALVES.flatMap((z) => [at(rod([-30, 402, z], [-46, 402, z], 8, 6), [VALVE_A])]),
});
/** Two rods in coils tell how far the nozzle's ring has moved (the rods are on the ring, see `nozzleRing`). */
export const nozzleSensors = (): Piece => ({
  unit: STROKE.map((a) => at(rod([0, 399, 158], [0, 399, 252], 7.5, 14), [a])),
  steel: STROKE.flatMap((a) => [at(rod([0, 399, 156], [0, 399, 164], 9, 14), [a]), at(rod([0, 399, 246], [0, 399, 256], 8.6, 6), [a]), block(a, 391.5, 180, 12, 8, 10), block(a, 391.5, 236, 12, 8, 10)]),
});

const METER_A = -4;
export const fuelMeter = (): Piece => ({
  alu: [ring(8.2, 15, 1374, 1424, 22).translate(...cyl(METER_A, 417, 0)), at(new THREE.BoxGeometry(22, 14, 26).translate(0, 432, 1402), [METER_A])],
  steel: [1370, 1424].map((z) => ring(8.2, 14, z, z + 5, 6).translate(...cyl(METER_A, 417, 0))),
});

/** A wire that feels a fire anywhere along its length: down one side of the belly and back up the other. */
const FIRE: P = [171, 189];
export const fireWire = (): Piece => {
  const r = 398;
  const loop: Spot[] = [[178, r, 1828], [175, r, 1812], [FIRE[0], r, 1780], [FIRE[0], r, 1300], [FIRE[0], r, 830], [173, r, 796], [180, r, 784], [187, r, 796], [FIRE[1], r, 830], [FIRE[1], r, 1300], [FIRE[1], r, 1780], [185, r, 1812], [182, r, 1828]];
  const clips = [1740, 1580, 1420, 1260, 1140, 1000, 860].flatMap((z) => FIRE.map((a): P => [a, z]));
  return {
    bearing: [wire(way(loop), 2.4, 26)],
    white: clips.map(([a, z]) => at(rod([0, r, z - 7], [0, r, z + 7], 5, 8), [a])),
    steel: [...clips.map(([a, z]) => block(a, 393.6, z, 20, 3.6, 9)), ...[176, 184].flatMap((a) => [1842, 1888].map((z) => block(a, 394, z, 20, 5, 18)))],
    unit: [arc([[396, 1828], [396, 1902], [420, 1902], [420, 1828]], 175, 185, 4)],
  };
};

// ----------------------------------------------------------------------------------------------------------- looms

/** The power of the generator: three thick cables to the terminals, three more to the panel for the aircraft. */
export const powerCables = (): Piece => {
  const list: Piece[] = [];
  const box0: V3[] = [1778, 1800, 1822].map((z): V3 => [GEN_X, SHAFT_Y + 98, z]);
  box0.forEach((p, i) => {
    const z = STUDS[i];
    const end = cyl(BLOCK_A, 434, z);
    list.push({
      sleeve: [wire([p, plus(p, [0, 1, 0], 14), [GEN_X - 40, SHAFT_Y + 124, p[2]], [GEN_X - 96, SHAFT_Y + 86, lerp(p[2], z, 0.4)], [GEN_X - 122, SHAFT_Y - 10, lerp(p[2], z, 0.8)], cyl(BLOCK_A + 5, 488, z), cyl(BLOCK_A, 462, z), end], 6, 20)],
      // Lugs, and the coils that measure the current.
      brass: [rod(plus(p, [0, 1, 0], -6), plus(p, [0, 1, 0], 14), 8.5, 12), at(rod([0, 432, z], [0, 442, z], 8.5, 12), [BLOCK_A])],
      unit: [at(ring(6.4, 15, -8, 8, 18).rotateX(Math.PI / 2).translate(0, 452, z), [BLOCK_A])],
    });
    const a = [-31.3, -34.5, -37.7][i];
    const to = [-21, -26, -31][i];
    const [face, d] = [cyl(to, 404, PANEL.z[0]), BACK];
    list.push(plug(face, d, 0.95), {
      sleeve: [wire([...way([[BLOCK_A + 3.6, 425, z], [a - 0.8, 424, z], [a, 409, z + 24], [a, 404.6, z + 60], [a, 404.6, 1975], [a, 414, 2020], [a, 414, 2080], [a, 414, 2150], [a, 405, 2200], [lerp(a, to, 0.7), 402, 2235]]), ...leave(face, d, 0.95).reverse()], 6, 20)],
    });
  });
  // Bars that hold the three side by side.
  for (const z of [1900, 1960]) list.push({ steel: [band(410.6, 413.2, z - 6, z + 6, -39.7, -29.3, 5), ...[-39.3, -36.1, -32.9, -29.7].map((a) => block(a, 401.4, z, 5, 19.4, 10))] });
  return join(...list);
};

const [A, B] = [3.6, 3];
const RIGHT = -82;
/** Right side: from the control unit back along the whole engine. */
export const harness = (): Piece => {
  const g7 = girth(7, A);
  const g4 = girth(4, A);
  const list: Piece[] = [];
  // Plugs on the rear face of the control unit, gathered into one bundle.
  const rear = [-84, -76, -68, -60, -52].map((a) => cyl(a, 428, 2200));
  rear.forEach((p) => list.push(plug(p, BACK)));
  const start: Spot = [RIGHT, 416, 2080];
  const looksOf: Look[] = ['cable', 'wire', 'cable', 'sleeve', 'cable'];
  [-84, -76, -68, -60].forEach((a, i) => list.push({ [looksOf[i]]: [wire([...leave(rear[i], BACK), ...way([[lerp(a, RIGHT, 0.35), 422, 2136], [RIGHT, 416, 2106], [RIGHT, 416, 2072]])], A)] }));
  list.push(
    { cable: [boot([RIGHT, 416, 2088], g7), boot([RIGHT, 416, 1590], g7), boot([RIGHT, 416, 1480], g7), boot([RIGHT, 416, 1176], g7), boot([RIGHT, 416, 668], g4)] },
    loom({ way: way([start, [RIGHT, 416, 1800], [RIGHT, 416, 1500], [RIGHT, 416, 1190]]), looks: ['cable', 'sleeve', 'cable', 'wire', 'cable', 'wire', 'white'], r: A }),
    loom({ way: way([[RIGHT, 416, 1186], [RIGHT, 415, 1000], [RIGHT, 415, 660]]), looks: ['cable', 'sleeve', 'wire', 'cable'], r: A }),
    ...[1960, 1820, 1660, 1540, 1400, 1240].map((z) => clip([RIGHT, 416, z], g7, RIBS)),
    ...[1080, 960, 830].map((z) => clip([RIGHT, 415, z], g4, RIBS)),
  );
  // To the control windings of the generator.
  const gen: V3 = [GEN_X, SHAFT_Y, 1682];
  list.push(plug(gen, BACK, 0.9), clip([-55.5, 401, 1890], 2.8, RIBS), clip([-55.5, 401, 1720], 2.8, RIBS), {
    cable: [wire([...leave(rear[4], BACK), ...way([[-49.5, 418, 2130], [-49, 414, 2090], [-49, 414, 2030], [-52, 404, 1965], [-55.5, 401, 1920], [-55.5, 401, 1660], [-52, 402, 1628], [-42, 408, 1616], [-30, 426, 1616]]), ...leave(gen, BACK, 0.9).reverse()], 2.8)],
  });
  // To the main fuel regulator.
  const reg = turned(-22, [-85, 452, 1450]);
  const regD = turned(-22, [-1, 0, 0]);
  list.push(plug(reg, regD), { wire: [wire([...way([[RIGHT, 416, 1596], [RIGHT + 2, 406, 1582], [-74, 397.5, 1578], [-50, 397.5, 1578], [-43, 400, 1560], [-40, 408, 1510]]), ...leave(reg, regD).reverse()], A)] });
  list.push(clip([-66, 397.5, 1578], A, 388, true));
  // To the block of valves under the pipe against ice.
  VALVES.forEach((z, i) => {
    const [p, d] = [cyl(VALVE_A, 460, z), out(VALVE_A)];
    list.push(plug(p, d, 0.8, false), { [i === 1 ? 'wire' : 'cable']: [wire([...way([[RIGHT, 416, 1486 - 4 * i], [RIGHT - 3, 409, 1478 - 7 * i], [-87, 411, 1476 - 7 * i], [-94, 411, 1476 - 7 * i], [-99, 401, 1476 - 7 * i], [-109, 401, 1472 - 7 * i], [-115, 404, 1464 - 7 * i], [-117.3, 420, lerp(1450, z, 0.4)], [-117.5, 462, z], [-119.4, 494, z]]), ...leave(p, d, 0.8).reverse()], 2.6)] });
  });
  // To the ignition unit.
  const [ign, ab] = [cyl(-58, 421, 1200), cyl(-52, 421, 1200)];
  const spark = cyl(-33.75, 432, 645);
  list.push(plug(ab, BACK, 0.8), plug(spark, out(-33.75), 0.8, false), { sleeve: [wire([...leave(ab, BACK, 0.8), ...way([[-48, 402, 1136], [-41, 400.6, 1112], [-39, 400.6, 1060], [-39, 400.6, 830], [-39, 405, 786], [-38.5, 416, 755], [-37.5, 440, 690], [-35, 466, 655]]), ...leave(spark, out(-33.75), 0.8).reverse()], 3.4)] }, ...[1020, 880].map((z) => clip([-39, 400.6, z], 3.4, RIBS - 0.4)));
  list.push(plug(ign, BACK, 0.8), { sleeve: [wire([...way([[RIGHT, 416, 1182], [RIGHT + 2, 405, 1166], [-76, 398, 1156], [-64, 398, 1146], [-60, 404, 1140]]), ...leave(ign, BACK, 0.8).reverse()], A)] });
  // To the flame detector and the sensor of the nozzle.
  const [fa, fr, fz] = FLAME;
  const fire = cyl(fa, fr + 58, fz);
  list.push(
    plug(fire, out(fa), 0.8, false),
    { sleeve: [wire([...way([[RIGHT, 415, 676], [RIGHT - 2, 415, 650], [-92, 416, 622], [-106, 416, 616], [-113.5, 424, 610], [-114.5, 462, 606], [-117, 478, 606]]), ...leave(fire, out(fa), 0.8).reverse()], A)] },
    { wire: [wire(way([[RIGHT, 415, 676], [RIGHT + 1, 414, 640], [RIGHT + 3, 414, 600], [RIGHT + 3, 413, 540], [RIGHT + 1, 406, 490], [-88, 399.5, 452], [-100, 399, 446], [-146, 399, 446], [-155, 403, 436], [-157.5, 412, 410], [-157.5, 412, 325], [-157.5, 409.5, 296], [-157.5, 402, 274], [-157.5, 399, 252]]), 2.8)] },
    ...[-104, -122, -140].map((a) => clip([a, 399, 446], 2.8, 388, true)),
  );
  return join(...list);
};
/** A point given at the top of the engine, turned to the angle a. */
function turned(a: number, [x, y, z]: V3): V3 {
  const w = (a * Math.PI) / 180;
  return [x * Math.cos(w) + y * Math.sin(w), y * Math.cos(w) - x * Math.sin(w), z];
}

const LEFT = 85.6;
/** Left side: from the monitoring unit under the oil pipes, along the tank and to the box that shares the wires out. */
export const harnessLeft = (): Piece => {
  const list: Piece[] = [];
  const g5 = girth(5, B);
  const rear = [40, 48, 56].map((a) => cyl(a, 418, MONITOR.z[0]));
  rear.forEach((p, i) => list.push(plug(p, BACK, 0.95), { [(['wire', 'cable', 'sleeve'] as Look[])[i]]: [wire([...leave(p, BACK, 0.95), ...way([[lerp(40 + 8 * i, 66, 0.5), 406, 2222], [65 + i, 402, 2212], [70 + i, 401.6, 2198]])], B)] }));
  // (Side by side where there is little room under the oil pipe.)
  const side = (p: THREE.Vector3): number => THREE.MathUtils.smoothstep(p.z, 1960, 2010);
  list.push(
    loom({ way: way([[70, 401.6, 2200], [74, 401.4, 2180], [78, 404.8, 2160], [80, 406.6, 2142], [80.3, 406.4, 2100], [80.3, 406.4, 2015], [82, 409, 1985], [LEFT, 413, 1955], [LEFT, 413, 1700], [LEFT, 413, 1400], [LEFT, 413, 900]]), looks: ['cable', 'wire', 'sleeve', 'cable', 'wire'], r: B, flat: side }),
    { cable: [boot([LEFT, 413, 1566], g5), boot([LEFT, 413, 1440], g5), boot([LEFT, 413, 1010], g5), boot([LEFT, 413, 893], g5)], steel: [band(409.8, 412, 2060, 2072, 77.4, 83.2, 3), ...[77.6, 83].map((a) => block(a, 400, 2066, 5, 24, 12))] },
    ...[1900, 1780, 1650, 1510, 1330, 1200, 1080, 950].map((z) => clip([LEFT, 413, z], g5, 402.6)),
  );
  // Oil level.
  const tank = cyl(56, 436, 1600);
  list.push(plug(tank, BACK, 0.8), { cable: [wire([...way([[LEFT, 413, 1572], [LEFT - 3, 406, 1556], [77, 398, 1548], [64, 398, 1545], [58, 408, 1548]]), ...leave(tank, BACK, 0.8).reverse()], 2.8)] });
  // Junction box: in at the front, out at the back.
  const jr = 416;
  const inlet = [65, 56].map((a) => cyl(a, jr, JUNCTION.z[1] - 3));
  inlet.forEach((p) => list.push(plug(p, AHEAD, 0.9)));
  list.push({ wire: [wire([...way([[LEFT, 413, 1446], [LEFT - 2, 409, 1452], [78, 401, 1462], [70, 404, 1462]]), ...leave(inlet[0], AHEAD, 0.9).reverse()], B)] });
  // The fuel meter on top of the engine.
  const [meter, md] = [cyl(METER_A, 438, 1402), out(METER_A)];
  list.push(plug(meter, md, 0.7), { cable: [wire([...leave(meter, md, 0.7), ...way([[-2, 470, 1420], [2, 446, 1452], [6, 414, 1478], [14, 401, 1486], [30, 399, 1486], [46, 401, 1478]]), ...leave(inlet[1], AHEAD, 0.9).reverse()], 2.8)] }, clip([34, 399, 1486], 2.8, RIBS - 3.8, true));
  const outlet = [53, 60, 66].map((a) => cyl(a, jr, JUNCTION.z[0] + 3));
  outlet.forEach((p) => list.push(plug(p, BACK, 0.9)));
  const reheat = turned(20, [78, 446, 1160]);
  const rd = turned(20, [1, 0, 0]);
  list.push(plug(reheat, rd, 0.9), { sleeve: [wire([...leave(outlet[0], BACK, 0.9), ...way([[49, 404, 1118], [43, 402, 1122], [38.6, 416, 1140]]), ...leave(reheat, rd, 0.9).reverse()], B)] });
  // The nozzle's other sensor, over the rings of fuel pipes.
  list.push(
    { wire: [wire([...leave(outlet[1], BACK, 0.9), ...way([[57, 403, 1112], [46, 401, 1080], [42, 401, 1040], [42, 401, 820], [42, 406, 785], [42, 414, 755], [42, 415, 640], [42, 411, 560], [40, 402, 505], [30, 400, 452], [24, 405, 436], [22.5, 412, 410], [22.5, 412, 325], [22.5, 409.5, 296], [22.5, 402, 274], [22.5, 399, 252]])], 2.8)] },
    ...[1010, 880].map((z) => clip([42, 401, z], 2.8, RIBS - 0.2)),
  );
  // Shaking, and the heat of the gas behind the turbine.
  const [sa, sr, sz] = SHAKE[1];
  const shake = cyl(sa, sr + 28, sz);
  const hot = cyl(EGT_OUT, 397, EGT_Z);
  list.push(
    plug(shake, out(sa), 0.75, false),
    { cable: [wire([...way([[LEFT, 413, 1016], [LEFT + 1.5, 420, 1002], [91, 428, 990], [94.5, 446, 985]]), ...leave(shake, out(sa), 0.75).reverse()], 2.6)] },
    plug(hot, out(EGT_OUT), 0.8, false),
    { sleeve: [wire([...way([[LEFT, 413, 900], [LEFT + 0.5, 414, 878], [89, 416, 852], [93.5, 430, 840]]), ...leave(hot, out(EGT_OUT), 0.8).reverse()], 2.8)] },
  );
  // From the last socket along to the rest of the bundle.
  list.push({ cable: [wire([...leave(outlet[2], BACK, 0.9), ...way([[70, 404, 1126], [78, 402, 1112], [83, 407, 1096], [LEFT, 413, 1070]])], B)] });
  return join(...list);
};

/** Round the fan's casing, in front of the units: joins the two of them and the sensors at the front. */
export const harnessFront = (): Piece => {
  const list: Piece[] = [];
  const Z = 2560;
  const R = 396;
  const g = girth(4, 2.8);
  const from = [-82, -66].map((a) => cyl(a, 428, 2500));
  const to = [38, 52].map((a) => cyl(a, 418, MONITOR.z[1]));
  from.forEach((p) => list.push(plug(p, AHEAD)));
  to.forEach((p) => list.push(plug(p, AHEAD, 0.95)));
  // (Humps over the tubes of two probes.)
  const ringWay: Spot[] = [[-94, 399, Z], [-104, R, Z], [-150, R, Z], [-152, 399, Z], [-157, 410, Z], [-163, 410, Z], [-168, 399, Z], [-172, R, Z], [-196, R, Z], [-240, R, Z], [-278, R, Z], [-283, 399, Z], [-287, 410, Z], [-293, 410, Z], [-298, 401, Z]];
  list.push(loom({ way: way(ringWay), looks: ['cable', 'wire', 'cable', 'sleeve'], r: 2.8, ties: 90 }), ...[-116, -140, -178, -206, -232, -258].map((a) => clip([a, R, Z], g, skin(Z), true)));
  list.push({ cable: [boot([-95, 399, Z], g, true), boot([-195, R, Z], g, true), boot([-220, R, Z], g, true), boot([-240, R, Z], g, true), boot([-297.5, 402, Z], g, true)] });
  from.forEach((p, i) => list.push({ [i ? 'wire' : 'cable']: [wire([...leave(p, AHEAD), ...way([[-86 + 6 * i, 420, 2562 + 8 * i], [-90, 404, 2561], [-95, 399, Z]])], 2.8)] }));
  to.forEach((p, i) => list.push({ [i ? 'sleeve' : 'cable']: [wire([...way([[62.6, 402, Z], [57, 404, 2562], [lerp(38 + 14 * i, 57, 0.4), 412, 2560]]), ...leave(p, AHEAD, 0.95).reverse()], 2.8)] }));
  // The probe that feels the air coming in.
  const [air, ad] = [cyl(165, 388, 2850), out(165)];
  list.push(plug(air, ad, 0.75, false), { wire: [wire([...way([[165, R, Z], [165, 397, 2584], [165, 402, 2640], [165, 407, 2690], [165, 407, 2715], [165, 402, 2760], [165, 418, 2806], [165, 430, 2832]]), ...leave(air, ad, 0.75).reverse()], 2.6)] }, clip([165, 402, 2640], 2.6, skin(2640)));
  // Speed of the shafts.
  SPEED.forEach(([a, r, z]) => {
    const [p, d] = [cyl(a, r + 24, z), out(a)];
    list.push(plug(p, d, 0.85, false), { cable: [wire([...way([[a, R, Z], [a, 393, 2530], [a, 388, 2450], [a, 388, 2300], [a, 402, 2215], [a, 409, 2160], [a, 424, 2126], [a, 446, 2108]]), ...leave(p, d, 0.85).reverse()], 2.6)] }, clip([a, 388, 2440], 2.6, skin(2440)), clip([a, 388, 2320], 2.6, skin(2320)));
  });
  // The wire that feels a fire.
  const alarm = cyl(182, 408, 1902);
  list.push(plug(alarm, AHEAD, 0.8), { sleeve: [wire([...way([[192, R, Z], [192.6, 392, 2530], [193, 388, 2460], [193, 388, 2300], [194, 402, 2215], [196, 409, 2150], [197, 409, 2010], [195, 406, 1975], [186, 404, 1955]]), ...leave(alarm, AHEAD, 0.8).reverse()], 2.8)] }, clip([193, 388, 2380], 2.8, skin(2380)));
  // Shaking of the fan's casing.
  const [sa, sr, sz] = SHAKE[0];
  const shake = cyl(sa, sr + 28, sz);
  list.push(plug(shake, out(sa), 0.75, false), { wire: [wire([...way([[120, R, Z], [118.6, 397, 2542], [118, 404, 2510], [118, 424, 2470]]), ...leave(shake, out(sa), 0.75).reverse()], 2.6)] });
  // From the control unit to the aircraft.
  const [exit, entry] = [cyl(-53, 428, 2500), cyl(-19, 404, PANEL.z[1])];
  list.push(plug(exit, AHEAD), plug(entry, AHEAD, 0.95), { wire: [wire([...leave(exit, AHEAD), ...way([[-49, 414, 2560], [-42, 400, 2560], [-26, 400, 2530]]), ...leave(entry, AHEAD, 0.95).reverse()], B)] });
  return join(...list);
};
