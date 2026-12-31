/**
 * Fast gas in numbers for the notebook: shock waves, the intake, the nozzle, and what the blades have to stand. Textbook
 * formulas for a perfect gas; the engine's figures come from cycle.ts, sizes from engine.ts. Assumed: the intake's ramps,
 * the surge line, the metal's temperature, a blade's mass.
 */
import { COLD, DESIGN, DRY, HOT, N1_MAX, N2_MAX, REHEAT, engineAt } from '../cycle';
import { HPC, HPC0, fanTip, hpcHub, hpcTip } from '../engine';
import { G } from '../physics';
import { rad } from './aero';

const P0 = 101325;
const K = COLD.k;

// ------------------------------------------------------------------------------------------------------------ shocks

/** Across a shock square to the flow: Mach number after it, ratios of pressure, temperature and total pressure. */
export function normalShock(m: number, k = K): { m2: number; p: number; t: number; total: number } {
  const p = 1 + ((2 * k) / (k + 1)) * (m * m - 1);
  const rho = ((k + 1) * m * m) / ((k - 1) * m * m + 2);
  return { m2: Math.sqrt((1 + ((k - 1) / 2) * m * m) / (k * m * m - (k - 1) / 2)), p, t: p / rho, total: rho ** (k / (k - 1)) * p ** (-1 / (k - 1)) };
}
/** The slanting shock off a ramp that turns the flow by `turn` degrees: its angle to the flow (degrees), Mach number and total pressure after it. */
export function rampShock(m: number, turn: number, k = K): { angle: number; m2: number; total: number } | null {
  const deflect = (b: number): number => Math.atan((2 / Math.tan(b)) * ((m * Math.sin(b)) ** 2 - 1) / (m * m * (k + Math.cos(2 * b)) + 2)) / rad;
  let [a, b] = [Math.asin(1 / m), Math.asin(1 / m)];
  for (; deflect(b) < turn; b += 0.0005) if (b > Math.PI / 2) return null;
  a = b - 0.0005;
  const angle = (a + b) / 2;
  const s = normalShock(m * Math.sin(angle), k);
  return { angle: angle / rad, m2: s.m2 / Math.sin(angle - turn * rad), total: s.total };
}
/** An intake with ramps (degrees each) and a last shock square to the flow: what part of the total pressure is left. */
export function recovery(m: number, ramps: number[]): number {
  let total = 1;
  for (const r of ramps) {
    const s = rampShock(m, r);
    if (!s) return NaN;
    total *= s.total;
    m = s.m2;
  }
  return total * (m > 1 ? normalShock(m).total : 1);
}
/** The two ramps at Mach number m, degrees (assumed): flat at M 1.2, steeper with the speed. */
export const rampsAt = (m: number): [number, number] => {
  const k = Math.min(1, Math.max(0, (m - 1.2) / 0.8));
  return [7 * k, 8 * k];
};
/** Pressure squeezed out of the air by the speed alone. */
export const ram = (m: number): number => (1 + ((K - 1) / 2) * m * m) ** (K / (K - 1));

// ------------------------------------------------------------------------------------------------------------ nozzle

/** Area over that of the throat at Mach number m, and the pressure left of the total one. */
export const areaRatio = (m: number, k = HOT.k): number => ((2 / (k + 1)) * (1 + ((k - 1) / 2) * m * m)) ** ((k + 1) / (2 * (k - 1))) / m;
export const pressureLeft = (m: number, k = HOT.k): number => (1 + ((k - 1) / 2) * m * m) ** (-k / (k - 1));
export function machFor(area: number, fast: boolean): number {
  let [a, b] = fast ? [1, 4] : [0.02, 1];
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (areaRatio(m) > area === fast) b = m;
    else a = m;
  }
  return (a + b) / 2;
}
/** Mach number of the jet when the nozzle lets it out at the air's pressure. */
export const jetMach = (p: number): number => Math.sqrt((2 / (HOT.k - 1)) * ((p / P0) ** ((HOT.k - 1) / HOT.k) - 1));
export const EXIT = { dry: jetMach(DRY.st['7'].p), reheat: jetMach(REHEAT.st['7'].p) };
/** Diameter of the throat, mm. */
export const throatOf = (area: number): number => 2000 * Math.sqrt(area / Math.PI);

// ------------------------------------------------------------------------------------------- compressor and turbine

/** Pressure ratio of one stage of the compressor, on average, and the speed of its first blades half-way up, m/s. */
export const STAGES = HPC.length;
export const HPR = DRY.st['3'].p / DRY.st['13'].p;
export const STAGE_RATIO = HPR ** (1 / STAGES);
const omega = (n: number): number => (n * 2 * Math.PI) / 60;
export const BLADE_SPEED = (omega(N2_MAX) * (hpcHub(HPC0) + hpcTip(HPC0))) / 2000;
export const FAN_TIP_SPEED = (omega(N1_MAX) * fanTip(2650)) / 1000;

/** The compressor's map: flow as a part of the full one, corrected for what the fan delivers, and its pressure ratio. */
export interface Working {
  flow: number;
  ratio: number;
}
export function workingPoint(n2: number): Working {
  const c = engineAt(n2)!;
  const flow = (e: typeof c): number => (e.st['3'].m * Math.sqrt(e.st['13'].t)) / e.st['13'].p;
  return { flow: flow(c) / flow(DRY), ratio: c.st['3'].p / c.st['13'].p };
}
/** The surge line (assumed): a quarter more pressure than the engine works at. */
export const surgeRatio = (flow: number): number => 1 + (HPR * 1.25 - 1) * flow ** 1.45 * 1.12;

/** Middle radius of the high-pressure turbine's blades, m; a blade's mass, kg (assumed). */
export const TURBINE_R = 0.2515;
export const BLADE = 0.1;
/** How many times its own weight a blade is pulled outwards. */
export const BLADE_G = (omega(N2_MAX) ** 2 * TURBINE_R) / G;
/** Metal of the blade at full thrust, °C, and where such alloys begin to melt (assumed). */
export const METAL = { hot: 980, melts: 1300 };
export const celsius = (t: number): number => t - 273.15;
/** Part of the way from the gas down to the cooling air that the metal is kept at. */
export const COOLED = (celsius(DESIGN.t4) - METAL.hot) / (celsius(DESIGN.t4) - celsius(DRY.st['3'].t));
/** Part of the core's air that cools the turbine (as in cycle.ts). */
export const COOLING = 0.13;

// ------------------------------------------------------------------------------------------- fuel and the two streams

/** Air for a kilogram of kerosene: just enough to burn it, and what goes through the chamber. */
export const AIR_EXACT = 14.7;
export const AIR_BURNT = (DRY.st['4'].m - DRY.fuel) / DRY.fuel;
/** Heat of the fuel, MW. */
export const HEAT = DRY.fuel * 43.1;
/** Part of the jet's energy that moves the aircraft: speed of the jet `out`, of the aircraft `v` (m/s). */
export const useful = (out: number, v: number): number => 2 / (1 + out / v);
