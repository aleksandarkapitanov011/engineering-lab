/**
 * Lobe (Roots type) blowers: the cycloidal rotor profile, the volume moved per turn, and the pressure, temperature and
 * power when one feeds an engine. Pure functions, mm, litres, bar (as boost gauges read) and kelvin.
 */
import type { Pt } from '../involute';
import { assertInRange, assertNonNegative, assertPositive } from './units';

export interface LobeRotor {
  /** Lobes per rotor. */
  lobes: number;
  /** Distance between the two rotor axes, mm: each pitch circle is half of it. */
  centres: number;
  /** How far the surface lies inside the exact profile, measured along its normal, mm (half the gap between rotors). */
  relief?: number;
}

const generatingRadius = (r: LobeRotor): number => r.centres / 4 / r.lobes;
/** Radius over the lobe tips of the exact profile, mm. */
export const lobeTipRadius = (r: LobeRotor): number => r.centres / 2 + 2 * generatingRadius(r);
/** Radius at the bottom between two lobes of the exact profile, mm. */
export const lobeRootRadius = (r: LobeRotor): number => r.centres / 2 - 2 * generatingRadius(r);

/**
 * Cross-section of a lobe rotor, anticlockwise, with a lobe on +x: an epicycloid outside the pitch circle and a
 * hypocycloid inside it, both drawn by a circle of 1/(2·lobes) of the pitch circle. Two equal rotors turning in
 * opposite directions at the same speed then touch at every angle (the cycloidal law of gearing).
 */
export function lobeProfile(rotor: LobeRotor, perArch = 20): Pt[] {
  if (!Number.isInteger(rotor.lobes) || rotor.lobes < 2 || !(rotor.centres > 0) || perArch < 2) throw new RangeError('Invalid lobe rotor');
  const R = rotor.centres / 2;
  const g = generatingRadius(rotor);
  const arch = Math.PI / rotor.lobes;
  const pts: Pt[] = [];
  for (let k = 0; k < 2 * rotor.lobes; k++) {
    const s = k % 2 ? -1 : 1; // lobe, then valley
    const turn = (k - 0.5) * arch;
    for (let i = 0; i < perArch; i++) {
      const t = (arch * i) / perArch;
      const q = R + s * g;
      const x = q * Math.cos(t) - s * g * Math.cos((q / g) * t);
      const y = q * Math.sin(t) - g * Math.sin((q / g) * t);
      pts.push([x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)]);
    }
  }
  const c = rotor.relief ?? 0;
  if (!c) return pts;
  return pts.map(([x, y], i) => {
    const a = pts[(i + pts.length - 1) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [x - ((b[1] - a[1]) / l) * c, y + ((b[0] - a[0]) / l) * c];
  });
}

/** Area inside a closed polygon, mm². */
export function polygonArea(pts: readonly Pt[]): number {
  let a = 0;
  pts.forEach(([x, y], i) => {
    const [u, v] = pts[(i + 1) % pts.length];
    a += x * v - u * y;
  });
  return Math.abs(a) / 2;
}

/**
 * Volume moved per turn of a blower with two equal lobe rotors, litres: both rotors carry the space between
 * their lobes and the casing (bore radius `boreR`) round the outside, over the length `L`. Leakage is not taken off.
 */
export function lobeBlowerDisplacement(rotor: LobeRotor, boreR: number, L: number): number {
  if (!(boreR > 0) || !(L > 0)) throw new RangeError('Invalid casing');
  return (2 * L * (Math.PI * boreR ** 2 - polygonArea(lobeProfile(rotor, 60)))) / 1e6;
}

/** Ratio (γ − 1)/γ of air. */
const KAPPA = 0.4 / 1.4;
/** Gas constant of air, J/(kg·K). */
const R_AIR = 287;

/** Air moved in a minute, m³: displacement `dispL` in litres a turn, `slipRpm` turns of it lost to the leaks. */
export function blowerFlowM3Min(dispL: number, rpm: number, slipRpm = 0): number {
  assertPositive('dispL', dispL);
  assertNonNegative('rpm', rpm);
  assertNonNegative('slipRpm', slipRpm);
  return (dispL * Math.max(0, rpm - slipRpm)) / 1000;
}

/** Power put into the air by a lobe blower, kW: it pushes the whole swept volume against the pressure difference. */
export function blowerPowerKw(dispL: number, rpm: number, boostBar: number): number {
  assertPositive('dispL', dispL);
  assertNonNegative('rpm', rpm);
  assertNonNegative('boostBar', boostBar);
  return ((dispL * rpm) / 60) * boostBar * 0.1;
}

/** Outlet temperature of a lobe blower, K: all its work stays in the air that gets through (share `etaV`). */
export function lobeOutletK(inletK: number, pressureRatio: number, etaV: number): number {
  assertPositive('inletK', inletK);
  assertInRange('etaV', etaV, 1e-6, 1);
  assertInRange('pressureRatio', pressureRatio, 1, 10);
  return inletK * (1 + (KAPPA * (pressureRatio - 1)) / etaV);
}

/** Outlet temperature of a perfect (isentropic) compressor, K: the lowest possible for this pressure ratio. */
export function isentropicOutletK(inletK: number, pressureRatio: number): number {
  assertPositive('inletK', inletK);
  assertInRange('pressureRatio', pressureRatio, 1, 10);
  return inletK * pressureRatio ** KAPPA;
}

export interface BoostInput {
  /** Volume of the blower, litres a turn, and its speed. */
  dispL: number;
  blowerRpm: number;
  /** Turns a minute lost to the leaks at a pressure difference of 1 bar; they grow with its square root. */
  slipRpmAt1Bar: number;
  /** Four-stroke engine behind it: swept volume (litres), speed and volumetric efficiency. */
  engineL: number;
  engineRpm: number;
  etaEngine: number;
  /** Air in front of the blower. */
  inletK: number;
  inletBar: number;
}

export interface BoostPoint {
  pressureRatio: number;
  boostBar: number;
  slipRpm: number;
  /** Share of the swept volume that gets through. */
  etaV: number;
  outletK: number;
  isentropicK: number;
  airKgS: number;
  /** Air the engine gets against the same engine without the blower. */
  airGain: number;
  /** Power put into the air, kW. */
  gasKw: number;
}

export interface BoostBalance {
  boostBar: number;
  slipRpm: number;
  etaV: number;
  outletK: number;
  /** Air delivered by the blower and taken by the engine, litres a minute at the state of the inlet. */
  supply: number;
  demand: number;
}

/** Both sides of the air balance at one pressure ratio between the blower and the engine. */
export function boostBalance(q: BoostInput, pressureRatio: number): BoostBalance {
  for (const k of ['dispL', 'blowerRpm', 'engineL', 'engineRpm', 'etaEngine', 'inletK', 'inletBar'] as const) assertPositive(k, q[k]);
  assertNonNegative('slipRpmAt1Bar', q.slipRpmAt1Bar);
  const boostBar = (pressureRatio - 1) * q.inletBar;
  const slipRpm = q.slipRpmAt1Bar * Math.sqrt(boostBar);
  const etaV = Math.max(1e-6, 1 - slipRpm / q.blowerRpm);
  const outletK = lobeOutletK(q.inletK, pressureRatio, etaV);
  return {
    boostBar, slipRpm, etaV, outletK,
    supply: q.dispL * q.blowerRpm * etaV,
    demand: (q.engineL / 2) * q.engineRpm * q.etaEngine * pressureRatio * (q.inletK / outletK),
  };
}

/**
 * Where a lobe blower and a four-stroke engine settle: the pressure between them rises until the engine takes away
 * as many kilograms of air as the blower delivers. Without enough air to fill the engine the boost is zero.
 */
export function matchBoost(q: BoostInput): BoostPoint {
  const short = (pr: number): boolean => {
    const b = boostBalance(q, pr);
    return b.supply <= b.demand;
  };
  let lo = 1;
  let hi = short(1) ? 1 : 4;
  for (let i = 0; i < 60 && hi > lo; i++) {
    const mid = (lo + hi) / 2;
    if (short(mid)) hi = mid;
    else lo = mid;
  }
  const { supply, demand, ...s } = boostBalance(q, lo);
  const density = (q.inletBar * 1e5) / (R_AIR * q.inletK);
  return {
    ...s,
    pressureRatio: lo,
    isentropicK: isentropicOutletK(q.inletK, lo),
    airKgS: (density * Math.min(supply, demand)) / 1000 / 60,
    airGain: lo * (q.inletK / s.outletK),
    gasKw: blowerPowerKw(q.dispL, q.blowerRpm, s.boostBar),
  };
}
