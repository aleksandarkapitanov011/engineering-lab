/**
 * The jet's electrical system: generators, batteries, electronics, servos, and the looms that join them. The wires are
 * drawn about three times as thick as real ones, or they could not be seen on a jet this long. Jet's frame, mm;
 * s is 1 on the right side and -1 on the left.
 */
import * as THREE from 'three';
import { cyl } from '../jet-engine/shapes';
import { BEAM, WING_RIBS, floor, roof, side } from './airframe';
import { GEN_X, SHAFT_Y, engineFrame } from './engine';
import type { Look, Piece } from './engineLooks';
import { rod, type V3 } from './engineShapes';
import { cut, reach } from './glb';
import { HINGES, TRACK, TRACKS, roundSlat } from './surfaces';
import { boot, clip, crate, girth, join, leave, link, loom, plug, plus, sleeve, track, tube, wire, type Track } from './wires';

type Side = 'R' | 'L';
const sign = (w: Side): number => (w === 'R' ? 1 : -1);
const each = (make: (s: number, w: Side) => Piece): Piece => join(make(1, 'R'), make(-1, 'L'));
const flip = (s: number, list: V3[]): V3[] => list.map(([x, y, z]) => [x, y, s * z]);
const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => new THREE.BoxGeometry(x1 - x0, y1 - y0, Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** Which point of a way lies at this x (or y, z). */
const find = (t: Track, value: number, k = 0): number => {
  const i = t.points.findIndex((p) => Math.abs(p[k]) === Math.abs(value));
  if (i < 0) throw new Error(`fighter jet: no point at ${value} on the wire's way`);
  return i;
};
/** Clips that hang a way on the frames at these places. A stand ends inside the frame, which is 6 to 51 mm off the skin. */
const hung = (t: Track, g: number, xs: number[]): Piece =>
  join(...xs.map((x) => {
    const i = find(t, x);
    const [, y, z] = t.points[i];
    return clip(t, i, g, [x, roof(x, y, z) - 30, z]);
  }));

const UP: V3 = [0, 1, 0];
const DOWN: V3 = [0, -1, 0];
const AHEAD: V3 = [1, 0, 0];
const BACK: V3 = [-1, 0, 0];
const out = (s: number): V3 => [0, 0, s];

// ------------------------------------------------------------------------------------------------------- the boxes

export const BOXES = {
  flightComputer: () => crate([9420, 9800], [2012, 2230], [-300, -20], 2000, 8),
  navUnit: () => crate([9420, 9800], [2012, 2200], [20, 300], 2000),
  airData: () => crate([9900, 10180], [2012, 2190], [-290, -30], 2000),
  missionComputer: () => crate([6690, 7010], [2504, 2690], [-225, -15], 2492, 7),
  radio: () => crate([6690, 7010], [2504, 2690], [15, 225], 2492),
  recorder: () => crate([6720, 6980], [2712, 2850], [-110, 110], 2692, 0, 'sleeve'),
  generatorControl: () => each((s) => crate([4570, 4860], [2484, 2640], s > 0 ? [25, 205] : [-205, -25], 2472)),
  converters: () => each((s) => crate([5700, 6010], [2484, 2670], s > 0 ? [25, 205] : [-205, -25], 2472, 8, 'alu')),
} satisfies Record<string, () => Piece>;

/** Two batteries, each with the bridges between its cells on top. */
export const batteries = (): Piece =>
  each((s) =>
    join(crate([6090, 6460], [2484, 2680], s > 0 ? [25, 205] : [-205, -25], 2472), {
      brass: [70, 160].flatMap((z) => [rod([6140, 2678, s * z], [6140, 2712, s * z], 11, 8), rod([6410, 2678, s * z], [6410, 2704, s * z], 9, 8)]).concat(block(6398, 6422, 2700, 2706, s * 62, s * 168)),
      steel: [block(6240, 6270, 2680, 2690, s * 30, s * 200)],
    }),
  );

/** The main panel: rails that every current passes, the relays that switch it, fuses in rows. */
const RAILS = [-60, 0, 60];
export const powerPanel = (): Piece =>
  join(crate([4980, 5560], [2484, 2650], [-205, 205], 2472), {
    brass: RAILS.map((z) => block(5110, 5520, 2672, 2682, z - 10, z + 10)),
    white: RAILS.flatMap((z) => [5150, 5480].map((x) => rod([x, 2648, z], [x, 2673, z], 10, 6))),
    alu: [5160, 5250, 5340].flatMap((x) => [-150, 150].map((z) => new THREE.CylinderGeometry(24, 24, 58, 12).translate(x, 2679, z))),
    red: [5440, 5470, 5500].flatMap((x) => [-115, 115].map((z) => new THREE.CylinderGeometry(8, 8, 22, 8).translate(x, 2660, z))),
  });

/** The radar: a flat plate with rows of slots on a joint that swings it, held by the ring in the nose. */
const RADAR_Y = 2050;
export function radar(): Piece {
  const disc = (r: number, x0: number, x1: number, seg = 40): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, x1 - x0, seg).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, RADAR_Y, 0);
  const rows = Array.from({ length: 11 }, (_, i) => -225 + 45 * i);
  const spoke = (a: number): THREE.BufferGeometry => {
    const [u, v] = [Math.sin(a), Math.cos(a)];
    const r = reach(cut('fuselage', 'x', 10900), 0, RADAR_Y, u, v) - 60;
    return rod([10900, RADAR_Y + 70 * v, 70 * u], [10900, RADAR_Y + r * v, r * u], 17, 8);
  };
  return {
    alu: [disc(262, 11330, 11350), disc(95, 10875, 10925, 24), ...[45, 135, 225, 315].map((a) => spoke((a * Math.PI) / 180))],
    unit: [disc(60, 10925, 11120, 20), block(11110, 11330, RADAR_Y - 26, RADAR_Y + 26, -26, 26), ...rows.map((h) => block(11349, 11356, RADAR_Y + h - 9, RADAR_Y + h + 9, -Math.sqrt(250 ** 2 - h * h), Math.sqrt(250 ** 2 - h * h)))],
    steel: [rod([11115, RADAR_Y - 90, 0], [11115, RADAR_Y + 90, 0], 26, 14), rod([11300, RADAR_Y, -80], [11300, RADAR_Y, 80], 20, 12), ...[-1, 1].map((k) => rod([11000, RADAR_Y + 50, k * 50], [11333, RADAR_Y + 120, k * 120], 9, 8))],
  };
}

/** The radar's transmitter behind the ring, and its computer on the shelf. */
export const radarUnit = (): Piece => {
  const drum = (r: number, x0: number, x1: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, x1 - x0, 28).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, RADAR_Y, 0);
  return join(crate([9900, 10180], [2012, 2230], [30, 290], 2000, 6), {
    alu: [drum(165, 10420, 10820), ...Array.from({ length: 9 }, (_, i) => drum(188, 10450 + 40 * i, 10458 + 40 * i))],
    steel: [drum(60, 10818, 10876), ...[45, 135, 225, 315].map((a) => {
      const [u, v] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
      const r = reach(cut('fuselage', 'x', 10250), 0, RADAR_Y, u, v) - 40;
      return rod([10440, RADAR_Y + 155 * v, 155 * u], [10252, RADAR_Y + r * v, r * u], 11, 8);
    })],
  });
};

// ------------------------------------------------------------------------------------------------------- the looms

const SEVEN: Look[] = ['sleeve', 'wire', 'cable', 'wire', 'sleeve', 'cable', 'wire'];
const G7 = girth(7, 7);
/** The main loom of a side: from the engine bay along the back, past the nose gear's bay, under the cockpit's floor. */
const MAIN: V3[] = [
  [760, 2105, 210], [850, 2125, 207], [1420, 2286, 200], [1500, 2300, 200], [2150, 2420, 200], [2230, 2434, 200], [2800, 2505, 200], [2900, 2519, 200], [3450, 2590, 200],
  [4100, 2640, 205], [4420, 2570, 250], [4700, 2507, 270], [5200, 2505, 272], [5400, 2505, 272], [5850, 2505, 273], [6480, 2500, 270], [6600, 2470, 290], [6690, 2340, 240],
  [6740, 2120, 180], [6820, 1930, 158], [7000, 1838, 152], [7400, 1812, 150], [8000, 1802, 150], [8300, 1800, 150], [8600, 1800, 150], [8950, 1805, 150],
];
const main = (s: number): Track => track(flip(s, MAIN));
/** Where the wires pass the wall in front of the pilot's feet: a plug on either face of it. */
const WALL: V3 = [0.823, 0.567, 0];
const wallAt = (s: number, z: number): V3 => [9000 + reach(cut('cockpit', 'z', s * z), 9000, 1805, 1, 0), 1805, s * z];

export function mainLoom(w: Side): Piece {
  const s = sign(w);
  const t = main(s);
  const last = t.points[t.points.length - 1];
  return join(
    loom(t, SEVEN),
    boot(t, t.points.length - 1, G7),
    hung(t, G7, [850, 1500, 2150, 2800, 3450, 4100]),
    ...[5200, 5850].map((x) => {
      const i = find(t, x);
      const [, y, z] = t.points[i];
      return clip(t, i, G7, [x, y, side(x, y, z) - s * 30]);
    }),
    ...[7400, 8000, 8600].map((x) => {
      const i = find(t, x);
      const [, y, z] = t.points[i];
      return clip(t, i, G7, [x, floor(x, y, z) + 14, z]);
    }),
    ...[105, 195].map((z) => join(plug(wallAt(s, z), [-WALL[0], -WALL[1], 0], 0.9, true), { cable: [wire([last, plus(last, AHEAD, 60), ...leave(wallAt(s, z), [-WALL[0], -WALL[1], 0], 0.9).reverse()], 10)] })),
  );
}
/** A branch: a boot on the main loom at x and the wire from there. */
const branch = (s: number, x: number): [Piece, V3] => {
  const t = main(s);
  return [boot(t, find(t, x), G7), t.points[find(t, x)]];
};

/** Three thick wires from each generator to its control unit, and from there over the panel to the batteries. */
const FEED: V3[] = [[1080, 2120, 700], [1070, 2170, 540], [1090, 2150, 380], [1115, 2128, 290], [1160, 2132, 195], [1235, 2205, 105], [1500, 2355, 70], [2150, 2462, 70], [2800, 2570, 70], [3450, 2670, 70], [4100, 2745, 72], [4350, 2705, 95], [4430, 2650, 112]];
export function feeders(): Piece {
  const G = girth(3, 11);
  return each((s, w) => {
    const f = engineFrame(w);
    const p = (v: V3): V3 => new THREE.Vector3(...v).applyMatrix4(f).toArray();
    const d = new THREE.Vector3(0, 0, -1).transformDirection(f).toArray();
    const gen = p([GEN_X, SHAFT_Y, 1690]);
    const t = track([[1140, 2045, gen[2]], ...flip(s, FEED)]);
    const end = t.points[t.points.length - 1];
    const first = t.points[0];
    return join(
      loom(t, ['sleeve', 'sleeve', 'sleeve'], 11, UP, 260),
      boot(t, 0, G, 60),
      boot(t, t.points.length - 1, G, 60),
      hung(t, G, [1500, 2150, 2800, 3450, 4100]),
      ...[0, 1, 2].map((i) => {
        const a = (i * 2 * Math.PI) / 3;
        const lug = p([GEN_X + 40 * Math.sin(a), SHAFT_Y + 40 * Math.cos(a), 1690]);
        const box: V3 = [4570, 2560, s * (55 + 60 * i)];
        const top: V3 = [4800, 2640, s * (55 + 60 * i)];
        const panel: V3 = [5040, 2650, s * (55 + 60 * i)];
        return join(plug(lug, d, 0.8, true), plug(box, BACK, 0.9, true), { sleeve: [wire([...leave(lug, d, 0.8), first], 10), wire([end, ...leave(box, BACK, 0.9).reverse()], 10)] }, link([top, UP], [panel, UP], [[4920, 2752, top[2]]], 'sleeve', 10, 0.9));
      }),
      // Converter and battery.
      ...[70, 160].map((z) => link([[5560, 2570, s * z], AHEAD], [[5700, 2570, s * z], BACK], [], 'sleeve', 10, 0.75)),
      { sleeve: [wire(flip(s, [[6140, 2708, 70], [6120, 2750, 70], [5980, 2775, 68], [5700, 2770, 62], [5540, 2730, 60], [5500, 2684, 60]]), 11)], brass: [rod([5500, 2680, s * 60], [5500, 2694, s * 60], 14, 8), rod([6140, 2704, s * 70], [6140, 2716, s * 70], 15, 8)] },
      { cable: [wire(flip(s, [[6140, 2708, 160], [6120, 2745, 160], [6050, 2740, 158], [6044, 2600, 150], [6050, 2474, 150]]), 10)], brass: [rod([6140, 2704, s * 160], [6140, 2716, s * 160], 15, 8), rod([6050, 2472, s * 150], [6050, 2482, s * 150], 14, 8)] },
    );
  });
}

/** From the wall into the nose: to the electronics on the shelf, the radar, the optical sensor and the heater of the probe. */
export function noseWiring(): Piece {
  const probe = track([[12600, 1925, 0], [12450, 1890, 25], [12300, 1858, 45], [11850, 1766, 60], [11300, 1726, 60], [11000, 1760, 60], [10900, 1792, 60], [10600, 1805, 20], [10400, 1890, -70], ...leave([10180, 2100, -160], AHEAD, 0.9).reverse()]);
  const heat = (x: number): Piece => clip(probe, find(probe, x), 7, [x, floor(x, 1900, probe.points[find(probe, x)][2]) + 12, probe.points[find(probe, x)][2]]);
  return join(
    each((s) => {
      const t = track(flip(s, [[9290, 1845, 150], [9420, 1900, 230], [9560, 1930, 330], [9700, 1940, 350], [9860, 1944, 350], [10040, 1945, 340]]));
      const g = girth(5, 7);
      const up = (x: number, y: number, x1: number, look: Look): Piece =>
        join(plug([x1, y, s * (x1 > 9850 ? 290 : 300)], out(s), 0.8), { [look]: [wire([t.points[find(t, x)], [x1 - 10, 2000, s * 392], [x1, y - 35, s * 388], ...leave([x1, y, s * (x1 > 9850 ? 290 : 300)], out(s), 0.8).reverse()], 7)] });
      return join(
        loom(t, ['wire', 'cable', 'wire', 'sleeve', 'cable']),
        ...[0, 3, 5].map((i) => boot(t, i, g)),
        clip(t, 1, g, [9420, 1994, s * 230]),
        clip(t, 4, g, [9860, 1994, s * 312]),
        ...[105, 195].map((z) => join(plug(wallAt(s, z), WALL, 0.9, true), { cable: [wire([...leave(wallAt(s, z), WALL, 0.9), plus(t.points[0], AHEAD, -30), t.points[0]], 10)] })),
        up(9700, 2110, 9620, 'wire'), up(9700, 2110, 9730, 'cable'), up(10040, 2110, 10060, 'wire'),
      );
    }),
    // Radar.
    ...[-60, 60].map((z) => link([[10420, RADAR_Y + 60, z], BACK], [[10180, 2130, 160 + z * 0.7], AHEAD], [], z > 0 ? 'sleeve' : 'wire', 8, 0.9)),
    // Optical sensor.
    link([[9820, 2650, 190], DOWN], [[9700, 2200, 230], UP], [[9790, 2440, 212]], 'wire', 7, 0.75),
    // Heater of the probe.
    plug([10180, 2100, -160], AHEAD, 0.9),
    { sleeve: [tube(probe.curve, 7)], brass: [rod([12590, 1925, 0], [13050, 1897, 0], 10, 8)] },
    ...[12300, 11850, 10900].map(heat),
  );
}

/** From the instruments and the side panels to the electronics. */
export function cockpitWiring(): Piece {
  const N: V3 = [0.654, -0.757, 0];
  return each((s) => {
    const [stub, from] = branch(s, 8300);
    const wall = (y: number): number => reach(cut('cockpit', 'x', 8300), s * 600, y, -s, 0);
    const p: V3 = [8300, 2080, s * (601.5 - wall(2080))];
    return join(
      ...[75, 180].map((z, i) => {
        const at: V3 = [9230, 1950 + reach(cut('cockpit', 'x', 9230), s * z, 1950, 0, 1), s * z];
        return link([at, N], [[9420, 2110, s * (z + 10)], BACK], [], i ? 'wire' : 'cable', 7, 0.85);
      }),
      stub, plug(p, out(s), 0.9),
      { wire: [wire([from, [8300, 1822, s * 262], [8300, 1862, s * 350], [8300, 1955, s * 392], [8300, 2045, s * 372], ...leave(p, out(s), 0.9).reverse()], 8)] },
    );
  });
}

/** Signals of each engine's own control: speed, temperature, throttle. */
export const engineWiring = (): Piece =>
  each((s, w) => {
    const f = engineFrame(w);
    const p = new THREE.Vector3(...cyl(s * 40, 388, 1540)).applyMatrix4(f).toArray();
    const d = new THREE.Vector3(...cyl(s * 40, 1, 0)).transformDirection(f).toArray();
    const [stub, from] = branch(s, 1420);
    const t = track([from, [1400, 2215, s * 262], [1370, 2150, s * 340], [1280, 2080, s * 420], ...leave(p, d).reverse()]);
    return join(stub, loom(t, ['wire', 'cable', 'sleeve'], 6, [1, 0.2, 0], 9e9), plug(p, d, 1, true));
  });

// -------------------------------------------------------------------------------------------------- wings, tail, wheels

const G3 = girth(3, 6);
/** Way through a wing, past its ribs to the light at the tip. */
const WING: V3[] = [[2145, 2096, 1810], [2126, 2087, 1980], ...WING_RIBS.slice(0, 1).map(([z, y, x]): V3 => [x, y, z]), [2085, 2061, 2430], ...WING_RIBS.slice(1).flatMap(([z, y, x]): V3[] => (z === 3900 ? [[x, y, z], [1846, 1970, 4000]] : [[x, y, z]])), [1220, 1886, 5150], [1095, 1872, 5270]];
const TIP: V3 = [1050, 1863, 5388];
const FLAP = { z: 2050, y: 2072, x: [1760, 1520] };
const AILERON = { z: 3980, y: 1950, x: [1300, 1070] };
/** The shaft that drives the slats runs along the front spar, under their tracks. */
const slatShaft = (z: number): V3 => {
  const at = (zf: number): V3 => roundSlat('R', zf, TRACK.shaft.r, TRACK.shaft.deg);
  const [a, b] = [at(2000), at(4000)];
  const f = (z - a[2]) / (b[2] - a[2]);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, z];
};

export function wingWiring(w: Side): Piece {
  const s = sign(w);
  const t = track(flip(s, WING));
  const [stub, from] = branch(s, 2230);
  const inner = track([from, ...flip(s, [[2205, 2312, 314], [2175, 2222, 460], [2150, 2212, 700], [2150, 2190, 1000], [2150, 2150, 1350], [2150, 2105, 1540]])]);
  const wall = side(2150, 2100, s * 1300);
  const wing = `wing${w}`;
  const root = s * (1650 + reach(cut(wing, 'x', 2150), s * 1650, 2100, s, 0));
  const servo = (i: number, [x, y, z]: V3, look: Look): Piece => join(boot(t, i, G3, 50), plug([x, y, z], AHEAD, 0.8), { [look]: [wire([t.points[i], [(t.points[i][0] + x + 90) / 2, y + 3, z], ...leave([x, y, z], AHEAD, 0.8).reverse()], 6)] });
  const motor = plus(flip(s, [slatShaft(2560)])[0], BACK, 26);
  const tip = flip(s, [TIP])[0];
  const end = t.points[t.points.length - 1];
  return join(
    stub, loom(inner, ['wire', 'cable', 'sleeve'], 6, [1, 0.3, 0]),
    ...[1000, 1350].map((z) => {
      const i = find(inner, z, 2);
      const [x, y] = inner.points[i];
      return clip(inner, i, G3, [x, roof(x, y, s * z) - 30, s * z]);
    }),
    // A plug on each side of the wall between the body and the wing.
    boot(inner, inner.points.length - 1, G3, 50), plug([2150, 2100, wall], out(-s), 0.9, true), plug([2150, 2100, root], out(s), 0.9, true),
    { cable: [wire([inner.points[inner.points.length - 1], ...leave([2150, 2100, wall], out(-s), 0.9).reverse()], 10), wire([...leave([2150, 2100, root], out(s), 0.9), t.points[0]], 10)] },
    loom(t, ['wire', 'cable', 'sleeve'], 6, UP), boot(t, 0, G3, 50),
    ...WING_RIBS.map(([z]) => {
      const i = find(t, z, 2);
      const [x, y] = t.points[i];
      return clip(t, i, G3, [x, y + reach(cut(wing, 'z', s * z), x, y, 0, 1) - 10, s * z]);
    }),
    servo(1, [FLAP.x[0], FLAP.y, s * FLAP.z], 'cable'), servo(find(t, 4000, 2), [AILERON.x[0], AILERON.y, s * AILERON.z], 'cable'),
    // Motor of the slats.
    boot(t, 3, G3, 50), plug(motor, BACK, 0.8), { sleeve: [wire([t.points[3], [2600, 2062, s * 2510], [3150, 2060, s * 2590], ...leave(motor, BACK, 0.8).reverse()], 7)] },
    // Light at the tip.
    boot(t, t.points.length - 1, G3, 50), plug(tip, out(-s), 0.6), { wire: [wire([end, ...leave(tip, out(-s), 0.6).reverse()], 6)] },
  );
}

/** A servo: its cylinder along x with the valve on it, and the straps that hold it. Its rod moves (surfaces.ts). */
function servoUnit([x0, x1]: number[], y: number, z: number, r: number, hold: (x: number) => [V3, V3]): Piece {
  return {
    alu: [rod([x0, y, z], [x1, y, z], r, 14), block(x1 + 40, x1 + 130, y - r * 0.62, y + r * 0.62, z - r - 10, z + r + 10)],
    steel: [rod([x1 + 14, y, z], [x1 - 6, y, z], r * 1.12, 14), ...[x0 - 25, x1 + 20].map((x) => rod(...hold(x), 9, 6))],
  };
}
/** Straps from skin to skin through a servo. `up`: along y, otherwise across. */
const between = (id: string, y: number, z: number, up: boolean) => (x: number): [V3, V3] => {
  const lines = up ? cut(id, 'z', z) : cut(id, 'y', y);
  const [a, b] = up ? [reach(lines, x, y, 0, 1), reach(lines, x, y, 0, -1)] : [reach(lines, x, z, 0, 1), reach(lines, x, z, 0, -1)];
  return up ? [[x, y - b + 3, z], [x, y + a - 3, z]] : [[x, y, z - b + 3], [x, y, z + a - 3]];
};

export function wingServos(w: Side): Piece {
  const s = sign(w);
  const at = (z: number): V3 => flip(s, [slatShaft(z)])[0];
  const pinions = TRACKS.map((z) => roundSlat('R', z, TRACK.shaft.r, TRACK.shaft.deg)[2]);
  return join(
    servoUnit(FLAP.x, FLAP.y, s * FLAP.z, 29, between(`wing${w}`, FLAP.y, s * FLAP.z, true)),
    servoUnit(AILERON.x, AILERON.y, s * AILERON.z, 22, between(`wing${w}`, AILERON.y, s * AILERON.z, true)),
    {
      alu: [rod(at(2480), at(2640), 27, 14)],
      steel: [rod(at(1930), at(3990), 8, 8)],
      // A pinion under each track.
      brass: pinions.map((z) => rod(at(z - 9), at(z + 9), 14.5, 14)),
    },
  );
}

/** Across the engine bay to the tail, down to the stabiliser's servo and up through the fin. */
const TAIL: V3[] = [[760, 2105, 210], [670, 2112, 340], [590, 2145, 520], [560, 2165, 720], [560, 2160, 950], [540, 2115, 1200], [440, 2060, 1370], [320, 2018, 1475], [200, 2003, 1500], [60, 1995, 1508], [-40, 1990, 1512]];
const FIN: V3[] = [[200, 2003, 1500], [178, 1975, 1560], [166, 1967, 1618], [150, 1985, 1650], [110, 2060, 1655], [100, 2097, 1658], [50, 2200, 1666], [-300, 2500, 1695], [-560, 2800, 1725], [-800, 3200, 1765], [-950, 3600, 1804], [-1150, 3900, 1831], [-1230, 4060, 1848]];
const STAB = { z: 1500, y: 1985, x: [-170, -460] };
const RUDDER = { z: 1728, y: 2880, x: [-760, -1040] };
/** The antenna at the top of the fin leans with it. */
const ANTENNA: [V3, V3] = [[-1262, 4170, 1859], [-1330, 4420, 1882]];

export function tailWiring(w: Side): Piece {
  const s = sign(w);
  const t = track(flip(s, TAIL));
  const fin = track(flip(s, FIN));
  const g = girth(2, 6);
  const end = t.points[t.points.length - 1];
  const stab: V3 = [STAB.x[0], STAB.y, s * STAB.z];
  const rudder: V3 = [RUDDER.x[0], RUDDER.y, s * RUDDER.z];
  const top = flip(s, [ANTENNA[0]])[0];
  const lean = new THREE.Vector3(...ANTENNA[0]).sub(new THREE.Vector3(...ANTENNA[1])).normalize();
  const d: V3 = [lean.x, lean.y, s * lean.z];
  const list = [
    loom(t, ['wire', 'cable', 'wire', 'sleeve'], 6, [0.5, 1, 0]), boot(t, 0, G7), boot(t, 8, girth(4, 6), 60), boot(t, 10, girth(4, 6), 50),
    ...[3, 4, 8].map((i) => clip(t, i, girth(4, 6), [t.points[i][0], roof(...t.points[i]) - 30, t.points[i][2]])),
    plug(stab, AHEAD, 0.9), { cable: [wire([end, ...leave(stab, AHEAD, 0.9).reverse()], 7)] },
    loom(fin, ['wire', 'cable'], 6, [1, 0, 0.2]),
    // A grommet in the body's skin, where the wires go up into the fin.
    { cable: [sleeve(fin.points[5], fin.at(5).d, g + 7, 16, 12)], steel: [sleeve(plus(fin.points[5], fin.at(5).d, -6), fin.at(5).d, g + 13, 5, 12)] },
    ...[2500, 3200, 3900].map((y) => {
      const i = find(fin, y, 1);
      const [x, , z] = fin.points[i];
      return clip(fin, i, g, [x, y, z - s * (reach(cut(`fin${w}`, 'y', y), x, z, 0, -s) - 8)]);
    }),
    boot(fin, find(fin, 2800, 1), g, 50), plug(rudder, AHEAD, 0.75), { cable: [wire([fin.points[find(fin, 2800, 1)], [-600, 2850, s * 1730], ...leave(rudder, AHEAD, 0.75).reverse()], 6)] },
    plug(top, d, 0.65), { wire: [wire([fin.points[fin.points.length - 1], ...leave(top, d, 0.65).reverse()], 6)] },
  ];
  if (w === 'L') {
    // Along the middle, under the braking parachute, to the light at the very end and the parachute's lock.
    const mid = track([[760, 2105, -210], [640, 2080, -150], [200, 2048, -90], [-350, 2012, -40], [-620, 1985, -14], [-780, 1929, 0], [-1100, 1928, 0], ...leave([-1215, 1962, 0], AHEAD, 0.8).reverse()]);
    list.push({ wire: [tube(mid.curve, 8)] }, plug([-1215, 1962, 0], AHEAD, 0.8), hung(mid, 8, [200, -350]));
  }
  return join(...list);
}

export function tailServos(w: Side): Piece {
  const s = sign(w);
  const { x, y, z } = STAB;
  const [sx, sy] = HINGES.stab[0];
  return join(
    servoUnit(x, y, s * z, 34, (at) => [[at, y, s * z], [at, roof(at, y, s * z) - BEAM, s * 1485]]),
    // Bearings of the stabiliser's shaft, on the floor of the beam beside the engine.
    { alu: [1585, 1645].map((at) => rod([sx, sy, s * at - 9], [sx, sy, s * at + 9], 21, 16)) },
    servoUnit(RUDDER.x, RUDDER.y, s * RUDDER.z, 21, between(`fin${w}`, RUDDER.y, s * RUDDER.z, false)),
  );
}
export const finAntenna = (w: Side): Piece => {
  const [a, b] = flip(sign(w), ANTENNA);
  const at = (f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  return { unit: [rod(a, at(0.3), 16, 10)], white: [rod(at(0.3), b, 11, 10)], brass: [0.45, 0.65, 0.85].map((f) => sleeve(at(f), [b[0] - a[0], b[1] - a[1], b[2] - a[2]], 13, 8, 10)) };
};

/** Red at the left wing tip, green at the right, white at the tail. */
export function navLights(): Piece {
  const dome = (p: V3, r: number, along: V3): THREE.BufferGeometry => new THREE.SphereGeometry(r, 14, 8).scale(along[0] ? 1.2 : 1.6, 1, along[0] ? 1 : 1.2).translate(...p);
  const lamp = (s: number): [THREE.BufferGeometry, THREE.BufferGeometry] => {
    const wall = 1 * s * (5200 + reach(cut(`wing${s > 0 ? 'R' : 'L'}`, 'x', TIP[0]), s * 5200, TIP[1], s, 0));
    return [rod([TIP[0], TIP[1], s * TIP[2]], [TIP[0], TIP[1], wall], 13, 10), dome([TIP[0], TIP[1], wall], 14, out(s))];
  };
  const [r, l] = [lamp(1), lamp(-1)];
  return { steel: [r[0], l[0], rod([-1392, 1958, 0], [-1372, 1958, 0], 26, 12)], green: [r[1]], red: [l[1]], white: [dome([-1393, 1958, 0], 20, BACK)] };
}

/** The front of the main leg, from the bay down to the brake. */
const LEG: V3[] = [[2790, 1770, 1480], [2824, 1500, 1480], [2868, 1296, 1480], [2890, 1200, 1480], [2938, 1060, 1480], [2944, 900, 1480], [2985, 805, 1480], [3036, 765, 1480]];
export function gearWiring(w: Side): Piece {
  const s = sign(w);
  const [stub, from] = branch(s, 2900);
  const bay = `bay${w}`;
  const wall = s * (1200 - reach(cut(bay, 'x', 2950), s * 1200, 1840, -s, 0));
  const outer: V3 = [2950, 1840, wall - s];
  const inner: V3 = [2950, 1840, wall + s];
  const brake: V3 = [2968, 700, s * 1480];
  const B: V3 = [0.9, 0.43, 0];
  const leg = track([...leave(inner, out(s), 0.9), ...flip(s, [[2940, 1838, 1150], [2905, 1832, 1320], [2845, 1818, 1440], ...LEG]), ...leave(brake, B, 0.8).reverse()]);
  // To the landing light, in front of the bay.
  const [stub2, from2] = branch(s, 4700);
  const front: V3 = [4300 + reach(cut(bay, 'z', s * 1200), 4300, 2050, 1, 0) + 2, 2050, s * 1200];
  return join(
    stub, plug(outer, out(-s), 0.9), plug(inner, out(s), 0.9), plug(brake, B, 0.8),
    { cable: [wire([from, ...flip(s, [[2900, 2400, 290], [2905, 2310, 345], [2920, 2262, 480], [2940, 2225, 720], [2950, 2110, 880], [2950, 1950, 905]]), ...leave(outer, out(-s), 0.9).reverse()], 8), tube(leg.curve, 7)] },
    ...[1500, 1200, 900].map((y) => {
      const i = find(leg, y, 1);
      const [x, , z] = leg.points[i];
      return { steel: [sleeve(leg.points[i], leg.at(i).d, 11, 16), rod([x, y, z], [x - 22, y, z], 7, 6)] };
    }),
    stub2, plug(front, AHEAD, 0.9),
    { sleeve: [wire([from2, ...flip(s, [[4700, 2455, 322], [4700, 2378, 382], [4694, 2330, 700], [4690, 2230, 1000], [4690, 2110, 1160]]), ...leave(front, AHEAD, 0.9).reverse()], 8)] },
  );
}
/** Steering and wheel sensors of the nose gear. */
export function noseGearWiring(): Piece {
  const [stub, from] = branch(-1, 6480);
  const wall = -400 + reach(cut('noseBay', 'x', 6330), -400, 2300, 1, 0);
  const outer: V3 = [6330, 2300, wall];
  const sheet = 1700 + reach(cut('noseBay', 'x', 6330), -100, 1700, 0, 1);
  const inner: V3 = [6330, sheet, -100];
  const low: V3 = [6402, 800, -20];
  const leg = track([...leave(inner, DOWN, 0.9), [6340, 1740, -70], [6370, 1600, -30], [6374, 1480, -22], [6340, 1330, -20], [6322, 1250, -20], [6326, 1178, -20], [6350, 1135, -20], [6372, 1100, -20], [6364, 1030, -20], [6356, 940, -20], [6334, 860, -20], ...leave(low, BACK, 0.8).reverse()]);
  return join(
    stub, plug(outer, out(-1), 0.9), plug(inner, DOWN, 0.9), plug(low, BACK, 0.8),
    { wire: [wire([from, [6460, 2430, -318], [6400, 2350, -378], ...leave(outer, out(-1), 0.9).reverse()], 8), tube(leg.curve, 7)] },
    ...[1480, 1100].map((y) => {
      const i = find(leg, y, 1);
      const [x, , z] = leg.points[i];
      return { steel: [sleeve(leg.points[i], leg.at(i).d, 11, 16), rod([x, y, z], [x + 24, y, z], 7, 6)] };
    }),
  );
}

/** From the main looms to the boxes on the shelves: control units, panel, computers. */
export const boxWiring = (): Piece =>
  each((s) => {
    const list: Piece[] = [];
    for (const [x, z, y, look] of [[4700, 130, 2640, 'wire'], [5400, 178, 2650, 'cable']] as const) {
      const [stub, from] = branch(s, x);
      const p: V3 = [x, y, s * z];
      if (x === 5400) list.push(stub);
      list.push(plug(p, UP, 0.8), { [look]: [wire([from, [x, 2600, s * 276], [x, 2700, s * 262], [x, y + 98, s * (z + 50)], ...leave(p, UP, 0.8).reverse()], 7)] });
    }
    const [stub, from] = branch(s, 6480);
    if (s > 0) list.push(stub);
    for (const [y, z, look] of [[2590, 70, 'wire'], [2590, 160, 'cable']] as const) {
      const p: V3 = [6690, y, s * z];
      list.push(plug(p, BACK, 0.8), { [look]: [wire([from, [6520, 2570, s * 262], [6560, 2592, s * (z + 40)], ...leave(p, BACK, 0.8).reverse()], 7)] });
    }
    const rec: V3 = [6720, 2780, s * 60];
    list.push(plug(rec, BACK, 0.8), { sleeve: [wire([from, [6500, 2620, s * 262], [6560, 2750, s * 160], ...leave(rec, BACK, 0.8).reverse()], 7)] });
    return join(...list);
  });

