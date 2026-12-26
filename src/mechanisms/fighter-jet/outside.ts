/** What shows on the skin – antennas, probes, beacons – and the braking parachute in the tail. Jet's frame, mm. */
import * as THREE from 'three';
import { floor, roof } from './airframe';
import type { Piece } from './engineLooks';
import { loft, rod, type V3 } from './engineShapes';
import { cut, reach } from './glb';
import { bottle, box, each, shaped } from './lines';
import { join } from './wires';

/** The skin's height over (or under) a place in the middle plane. */
const back = (x: number): number => roof(x, 2100, 0);
const belly = (x: number): number => floor(x, 1990, 0);

/** Blades of the radio and the navigation: swept back, thin, on a small foot. */
export function antennas(): Piece {
  const blade = (x: number, up: number, high: number, long: number): THREE.BufferGeometry => {
    const y = (u: number): number => (up > 0 ? back(u) : belly(u));
    // The foot follows the skin, the top edge is straight.
    const at = (k: number): V3[] => {
      const [a, b] = [x - 0.55 * high * k, x - long - 0.35 * high * k + 0.25 * long * k];
      const w = 9 - 5 * k;
      const h = (v: number): number => (1 - k) * (y(v) - up * 3) + k * (y(x) + up * high);
      return [[a, h(x), 0], [(a * 2 + b) / 3, h(x - long / 3), w], [b, h(x - long), 0], [(a * 2 + b) / 3, h(x - long / 3), -w]];
    };
    return loft([at(0), at(1)]);
  };
  return { duct: [blade(5050, 1, 190, 210), blade(8900, -1, 150, 190), blade(7650, -1, 110, 150)] };
}

/** On the sides of the nose: vanes that turn into the flow, small pressure probes, a thermometer below. */
export const probes = (): Piece =>
  each((s) => {
    const wall = (x: number, y: number): number => s * (100 + reach(cut('fuselage', 'x', x), s * 100, y, s, 0));
    const [v, q] = [wall(10480, 2060), wall(9760, 2030)];
    const vane: V3[][] = [0, 1].map((k) => [[10486 - 4 * k, 2060, v + s * (8 + 62 * k)], [10470, 2063, v + s * (8 + 62 * k)], [10410 + 20 * k, 2060, v + s * (8 + 62 * k)], [10470, 2057, v + s * (8 + 62 * k)]]);
    return join(
      { unit: [rod([10470, 2060, v - s * 10], [10470, 2060, v + s * 9], 26, 18), loft(vane)], steel: [rod([9760, 2030, q - s * 8], [9760, 2030, q + s * 62], 11, 10), rod([9750, 2030, q + s * 62], [9900, 2030, q + s * 62], 9, 10)] },
      s > 0 ? { alu: [rod([9650, belly(9650) + 8, 0], [9640, belly(9650) - 60, 0], 12, 10), rod([9630, belly(9650) - 60, 0], [9685, belly(9650) - 60, 0], 14, 12)] } : {},
    );
  });

/** Red lights that flash when the engines run, on the back and under the belly. */
export const beacons = (): Piece => {
  const [a, b] = [[3950, back(3950), 1], [4250, belly(4250), -1]].map(([x, y, up]) => ({ x, y, up }));
  return {
    steel: [a, b].map(({ x, y, up }) => rod([x, y - up * 9, 0], [x, y + up * 7, 0], 44, 22)),
    red: [a, b].map(({ x, y, up }) => shaped([x, y + up * 6, 0], [0, up, 0], [[34, 0], [34, 16], [28, 34], [15, 45], [0.5, 48]], 20)),
  };
};

/** The box of the braking parachute with the folded cloth, its lines and the lock that lets it go. */
export const PARACHUTE = { x0: -1130, x1: -800, y: 2008, r: 58 };
export const parachute = (): Piece => {
  const { x0, x1, y, r } = PARACHUTE;
  return {
    alu: [bottle([x1 + 14, y, 0], [x0 + 60, y, 0], r, 22, 0.3)],
    sleeve: [shaped([x0 + 78, y, 0], [-1, 0, 0], [[r - 5, 0], [r - 3, 20], [r - 9, 50], [22, 74], [0.5, 77]], 16)],
    steel: [x1 - 40, x0 + 110].map((x) => rod([x - 9, y, 0], [x + 9, y, 0], r + 3, 22)).concat([x1 - 40, x0 + 110].map((x) => box(x - 9, x + 9, y - 6, y + 6, -84, 84))),
  };
};
