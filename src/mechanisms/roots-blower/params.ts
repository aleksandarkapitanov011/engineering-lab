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
import { bearingL10h, beltSpeed, lobeBlowerDisplacement, lobeProfile, matchBoost, polygonArea, toothForces, torqueFromPower, type BoostInput, type BoostPoint, type LobeRotor } from '../../core/engineering';

/** Distance between the rotor axes; the timing gears have it as their pitch diameter. */
export const A = 90;
export const X_DRIVE = A / 2;

/** The rotors: three lobes, twisted by 60° from end to end, 0.2 mm between them. */
export const ROTOR: LobeRotor & { L: number; twist: number } = { lobes: 3, centres: A, relief: 0.1, L: 200, twist: Math.PI / 3 };

/** The casing: bore, half-length of the chamber, barrel and ribs, end bands with their screws, windows and foot. */
export const CASE = { bore: 60.05, half: 100.3, wall: 67, ribR: 74, bandR: 76, screwR: 73.5, lugR: 9.5, windowX: 40, windowZ: 80, bar: 8, top: 78, foot: -80, footX: 122, footT: 12 };

/** Timing gears: equal, so both rotors turn at one speed. */
export const GEAR = { m: 3, z: 30, b: 18, z0: 128, backlash: 0.08 };

/** Bearings 6205 and 6204; C: published dynamic rating, N. */
export const BRG_FRONT = { d: 25, D: 52, B: 15, n: 9, ball: 7.94, z0: 108, C: 14800 };
export const BRG_REAR = { d: 20, D: 47, B: 14, n: 8, ball: 7.94, z0: -121, C: 13500 };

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

// ------------------------------------------------------------------ On the engine

/** Area between the lobes of one rotor and its bore, mm²: what each rotor carries along, over the length L. */
export const CARRIED_AREA = Math.PI * CASE.bore ** 2 - polygonArea(lobeProfile(ROTOR, 60));

/** The engine under the blower (assumed): a four-stroke V8, 4.6 litres, with a 60-tooth pulley on its crankshaft. */
export const ENGINE = { litres: 4.6, etaV: 0.9, crankZ: 60, maxRpm: 6000 };
/** Air in front of the scoop: 20 °C at sea level. */
export const INLET = { K: 293, bar: 1.013 };
/** Gap between the rotors, mm, and the turns a minute that leak back through it at 1 bar (assumed, in proportion). */
export const GAP = 2 * (ROTOR.relief ?? 0);
const SLIP_AT_1BAR = 1300;
/** Bearings, seals, gears and the belt pass on this share of the power (assumed). */
export const ETA_MECH = 0.9;
/** Pull of a toothed belt on its shaft against its turning force (assumed: pretension included). */
export const BELT_PULL = 1.5;
/** Limits of the checks (assumed, usual practice): boost without an intercooler, air temperature, speeds, bearing life. */
export const LIMIT = { boostBar: 0.8, outletC: 110, beltMs: 50, blowerRpm: 11000, lifeH: 3000 };

export interface Config {
  /** Teeth of the pulley on the blower. */
  pulleyZ: number;
  /** Swept volume of the engine, litres, and its speed. */
  litres: number;
  engineRpm: number;
  /** Gap between the rotors, mm. */
  gap: number;
  /** Pull of the belt on the shaft against its turning force. */
  beltPull: number;
}
export const DEFAULT_CONFIG: Config = { pulleyZ: PULLEY.z, litres: ENGINE.litres, engineRpm: 5000, gap: GAP, beltPull: BELT_PULL };

export interface Blower extends BoostPoint {
  cfg: Config;
  /** Turns of the blower for one of the engine, and its speed. */
  i: number;
  n: number;
  /** Swept air, m³/min, and pockets emptied a second. */
  sweptM3Min: number;
  pocketHz: number;
  /** Power (kW) and torque (N·m) at the pulley. */
  shaftKw: number;
  T: number;
  /** Belt: speed m/s, turning force and pull on the shaft, N. */
  beltV: number;
  Fu: number;
  Fbelt: number;
  /** Pressure force on one rotor (upwards), and the forces between the timing gears, N. */
  Fp: number;
  Ft: number;
  Fr: number;
  /** Loads of the busiest bearings, N: front and rear of the driven rotor, front one in the snout; and their lives, h. */
  load: { front: number; rear: number; snoutA: number; snoutB: number };
  life: { front: number; rear: number; snoutB: number };
}

export const pulleyPd = (z: number): number => (z * PULLEY.pitch) / Math.PI;
const midOf = (z0: number, B: number): number => z0 + B / 2;

/** The blower and its engine as the shared library asks for them. */
export const airInput = (cfg: Config): BoostInput => ({
  dispL: DISPLACEMENT, blowerRpm: (cfg.engineRpm * ENGINE.crankZ) / cfg.pulleyZ, slipRpmAt1Bar: (SLIP_AT_1BAR * cfg.gap) / GAP,
  engineL: cfg.litres, engineRpm: cfg.engineRpm, etaEngine: ENGINE.etaV, inletK: INLET.K, inletBar: INLET.bar,
});

/** The blower at work on an engine: pressure, heat, power and the forces on its parts. */
export function analyse(cfg: Config): Blower {
  const i = ENGINE.crankZ / cfg.pulleyZ;
  const n = cfg.engineRpm * i;
  const b = matchBoost(airInput(cfg));
  const shaftKw = b.gasKw / ETA_MECH;
  const T = torqueFromPower(shaftKw, n);
  const pd = pulleyPd(cfg.pulleyZ);
  const Fu = (2000 * T) / pd;
  const Fbelt = cfg.beltPull * Fu;
  // The pressure acts on the rotor seen from below: its diameter times its length.
  const Fp = b.boostBar * 0.1 * 2 * (CASE.bore - 0.15) * ROTOR.L;
  // Half of the torque goes on to the driven rotor. The gear overhangs the front bearing.
  const { Ft, Fr } = toothForces(T / 2, GEAR.m * GEAR.z);
  const zf = midOf(BRG_FRONT.z0, BRG_FRONT.B);
  const zr = midOf(BRG_REAR.z0, BRG_REAR.B);
  const span = zf - zr;
  const share = -zr / span;
  const over = (midOf(GEAR.z0, GEAR.b) - zr) / span;
  // On the driven rotor the tooth force pushes up, as the pressure does.
  const front = Math.hypot(Fp * share + Ft * over, Fr * over);
  const rear = Math.hypot(Fp * (1 - share) - Ft * (over - 1), Fr * (over - 1));
  // The pulley overhangs the snout.
  const za = midOf(SNOUT.brgA, BRG_FRONT.B);
  const zb = midOf(SNOUT.brgB, BRG_FRONT.B);
  const zp = midOf(PULLEY.z0, PULLEY.w);
  const snoutB = (Fbelt * (zp - za)) / (zb - za);
  const life = (C: number, P: number): number => bearingL10h(C, Math.max(P, 1), 'ball', n);
  return {
    ...b, cfg, i, n, sweptM3Min: (DISPLACEMENT * n) / 1000, pocketHz: (2 * ROTOR.lobes * n) / 60, shaftKw, T,
    beltV: beltSpeed(pd, n), Fu, Fbelt, Fp, Ft, Fr,
    load: { front, rear, snoutA: snoutB - Fbelt, snoutB },
    life: { front: life(BRG_FRONT.C, front), rear: life(BRG_REAR.C, rear), snoutB: life(BRG_FRONT.C, snoutB) },
  };
}
export const B0 = analyse(DEFAULT_CONFIG);
export const celsius = (K: number): number => K - 273;

// ------------------------------------------------------------------ The air pockets

/** Half of the closed wall of a bore, measured from its outermost point to the edge of a window, rad. */
export const WALL_HALF = Math.acos((CASE.windowX - X_DRIVE) / CASE.bore);
/** Half of the angle over which a pocket is shut off from both windows along its whole twisted length, rad. */
export const CLOSED_HALF = WALL_HALF - Math.PI / ROTOR.lobes - (ROTOR.twist * CASE.windowZ) / ROTOR.L;
/** Air in one pocket, litres. */
export const POCKET_L = DISPLACEMENT / 2 / ROTOR.lobes;

/** How far a pocket (its middle) has come past the outermost point of the bore, rad: − at the inlet, + at the outlet. */
export function pocketPhase(drive: boolean, k: number, angle: number): number {
  const pitch = (2 * Math.PI) / ROTOR.lobes;
  const turned = drive ? angle - pitch * (k + 0.5) : angle + pitch * (k + 0.5) - Math.PI;
  return Math.atan2(Math.sin(turned), Math.cos(turned));
}
export type PocketState = 'inlet' | 'closed' | 'outlet';
export const pocketState = (phase: number): PocketState => (phase < -CLOSED_HALF ? 'inlet' : phase > CLOSED_HALF ? 'outlet' : 'closed');
