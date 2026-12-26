/**
 * Every dimension of the engine-driven supercharger in one place (mm).
 *
 * A lobe blower on top of a V8: a toothed belt turns the pulley, the input shaft and the drive rotor; a pair of equal
 * spur gears turns the second rotor the other way, so the lobes never touch. Air comes in through the scoop and its
 * three throttles, goes round the outside of the two rotors between the lobes and the casing, and leaves downwards.
 *
 * World frame: z along the rotor axes, the pulley at the front (+z); y up; the drive rotor at x = +45, the driven one
 * at x = −45. Seen from the front the drive rotor turns clockwise, as the crankshaft does.
 *
 * It is a representative unbranded unit: the sizes are our own, chosen in the usual proportions of such blowers. The
 * bearings are standard sizes (ISO 15: 6204, 6205).
 */
import { lobeBlowerDisplacement, type LobeRotor } from '../../core/engineering';

/** Distance between the rotor axes; the timing gears have it as their pitch diameter. */
export const A = 90;
export const X_DRIVE = A / 2;

/** The rotors: three lobes, twisted by 60° from end to end, 0.2 mm between them. */
export const ROTOR: LobeRotor & { L: number; twist: number } = { lobes: 3, centres: A, relief: 0.1, L: 200, twist: Math.PI / 3 };

/** The casing: bore, half-length of the chamber, barrel and ribs, end bands with their screws, windows and foot. */
export const CASE = { bore: 60.05, half: 100.3, wall: 67, ribR: 74, bandR: 76, screwR: 73.5, lugR: 9.5, windowX: 40, windowZ: 80, bar: 8, top: 78, foot: -80, footX: 122, footT: 12 };

/** Timing gears: equal, so both rotors turn at one speed. */
export const GEAR = { m: 3, z: 30, b: 18, z0: 128, backlash: 0.08 };

export const BRG_FRONT = { d: 25, D: 52, B: 15, n: 9, ball: 7.94, z0: 108 }; // 6205
export const BRG_REAR = { d: 20, D: 47, B: 14, n: 8, ball: 7.94, z0: -121 }; // 6204

/** Faces along z of the end plates, the gear cover and its snout. */
export const PLATE = { front0: CASE.half, front1: 124.3, rear0: -124.3, rear1: -CASE.half };
export const COVER = { flange1: 132, cavity1: 168, wall1: 176, cavityR: 53, R: 60, faceR: 49 };
export const SNOUT = { flangeR: 47, flange1: 185, screwR: 40, end: 262, brgA: 177, brgB: 238, seal: 254 };
export const INPUT = { flange0: 159, flange1: 167, flangeR: 33, pinR: 27, pinD: 8, pins: 3, end: 296 };

/** Pulley of an 8 mm toothed belt with round teeth (ISO 13050, 8M): the outside lies 0.69 mm under the pitch line. */
export const PULLEY = { z: 36, pitch: 8, pld: 0.686, toothH: 3.45, z0: 266, w: 44 };
export const PULLEY_PD = (PULLEY.z * PULLEY.pitch) / Math.PI;

/** The scoop on its adapter: throttle bores and their plane. */
export const HAT = { floor: 100, throttleX: [-60, 0, 60], throttleY: 134, throttleR: 26, throttleZ: 92, open: (35 * Math.PI) / 180 };

/** Air moved per turn, litres (calculated from the profile, leakage not taken off). */
export const DISPLACEMENT = lobeBlowerDisplacement(ROTOR, CASE.bore, ROTOR.L);
