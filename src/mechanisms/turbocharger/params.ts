/**
 * Every dimension of the turbocharger in one place (mm).
 *
 * World frame: z along the shaft, the compressor at the front (+z), the turbine at the back; y up; the flange for the
 * exhaust gas points down, at the left. Seen from the front the shaft turns clockwise.
 *
 * It is a representative unbranded unit for a two-litre petrol engine: the sizes are our own, in the usual proportions.
 * The outsides of the two housings come from a model by another author (see glb.ts); sizes.json holds what the script
 * that cuts our passages into them (scripts/bake-turbo.mjs) shares with the code here.
 */
import { matchTurbo, shaftTorsionStress, tipSpeed, torqueFromPower, wheelPressureRatio, type TurboInput, type TurboPoint } from '../../core/engineering';
import type { Pt } from '../../core/involute';
import S from './sizes.json';

export const COMP = S.compressor;
export const TURB = S.turbine;

/** Wheels: blades (main and short ones), hub radius at the axial end, thickness of a blade, length of the hub. */
export const CWHEEL = { ...COMP.wheel, main: 6, split: 6, hub: 6.5, blade: 0.8, nose: 40, bore: 2.75, d2: 2 * COMP.wheel.r2 };
export const TWHEEL = { ...TURB.wheel, main: 10, hub: 7, blade: 1.2, nose: -60, d2: 2 * TURB.wheel.r2 };

/** The shaft: one piece with the turbine wheel. Seal land, journals in the two bushes, the shoulder for the thrust collar, the neck and the thread. */
export const SHAFT = { d: 8, neck: 5.5, step: 3.4, end: 47, sealD: 14, seal0: -31.5, seal1: -25.5, thread: 41 };

/** Floating bushes (d inside, D outside, width B, left face of each), the gaps for the oil films on the diameter, the snap rings beside them. */
export const BUSH = S.bush;
/** Speed of a floating bush against the shaft: about a quarter (assumed; measured values lie between 0.2 and 0.3). */
export const BUSH_RATIO = 0.25;
/** Thrust bearing: a fixed bronze plate between two collars on the shaft; `pads`: the share of its face that carries. */
export const THRUST = { ...S.thrust, pads: 0.7, back: 3.4, front: 13.8 };
/** Bearing housing and back plate (scripts/bake-turbo.mjs cuts them). */
export const CORE = S.core;
export const PLATE = S.plate;
/** Thin steel cup between the bearing housing and the turbine wheel. */
export const SHIELD = { z0: CORE.noseZ, z1: -36, r: 26.7, bore: 13.6, t: 0.8 };
/** V-band clamp over the two lips: its section is in parts.ts. */
export const CLAMP = { r: 37.6, bolt: 6, at: 45, z: -19.3 };
/** Wastegate: axis of the valve's pin, the valve, the lever outside with its pin, the rod to the actuator, the angle when open. */
export const GATE = { x: TURB.lever.x, y: TURB.lever.y, z: TURB.lever.z, d: TURB.lever.d, valve: TURB.port.at as Pt, valveR: 11, valveT: 4, face: TURB.housing.portFace, pinY: 2, leverX: [-77.2, -75.2], rodX: S.actuator.x, rodY: S.actuator.y, rodZ: 33.4, open: (30 * Math.PI) / 180 };

// ------------------------------------------------------------------ At work

/** Air before the compressor and gas before the turbine: warm day, full load (assumed). */
export const INLET = { K: 298, bar: 1 };
export const GAS = { K: 1173, backBar: 1.1 };
/** Efficiencies, the work coefficient of the wheel, the effective throat of the turbine: assumed, usual for this size. */
const ASSUMED = { etaC: 0.74, psi: 0.7, etaT: 0.68, etaMech: 0.95, cooler: 0.7, airFuel: 13 };
export const THROAT = 450;
/** `etaV`: how full the cylinders get (assumed). */
export const ENGINE = { litres: 2, maxRpm: 6500, idle: 1000, etaV: 0.92 };
/**
 * Limits of the checks. Yield of the milled aluminium wheel at 120 °C and of the shaft's steel in shear, pressure on
 * the thrust pads: usual values. Flow: the widest V̇/(d²·U) the wheel takes, assumed (the narrowest: `surgePhi`).
 */
export const LIMIT = { rpm: 130000, wheelMpa: 330, shaftMpa: 200, thrustMpa: 3, gasBar: 2.6, outletC: 160, choke: 0.17 };
/** Below this flow the air breaks away from the blades and surges back; the higher the boost, the sooner (assumed line). */
export const surgePhi = (boostBar: number): number => 0.02 + 0.03 * boostBar;
/** The picture turns this many times slower than the numbers say, or the blades would only flicker (see model.ts). */
export const SLOWER = 20;

export interface Config {
  litres: number;
  engineRpm: number;
  /** Boost at which the wastegate opens, bar. */
  gateBar: number;
  /** Effective throat of the turbine housing, mm². */
  throat: number;
  /** Intercooler: the share of the heat it takes away. */
  cooler: number;
}
export const DEFAULT_CONFIG: Config = { litres: ENGINE.litres, engineRpm: 5000, gateBar: 1, throat: THROAT, cooler: ASSUMED.cooler };

export interface Turbo extends TurboPoint {
  cfg: Config;
  /** Torque in the shaft between the wheels (N·m) and the shear stress in its neck (MPa). */
  T: number;
  tau: number;
  /** Stress at the bore of the compressor wheel, MPa. */
  sigma: number;
  /** Pull of the compressor wheel towards its inlet, of the turbine wheel towards its outlet, and what the thrust bearing holds, N. */
  Fc: number;
  Ft: number;
  Fa: number;
  thrustMpa: number;
  /** Rubbing speed at the journals, m/s. */
  journal: number;
  /** Flow coefficient of the compressor. */
  phi: number;
}

export const turboInput = (c: Config): TurboInput => ({
  engineL: c.litres, engineRpm: c.engineRpm, etaEngine: ENGINE.etaV, inletK: INLET.K, inletBar: INLET.bar, d2: CWHEEL.d2, etaC: ASSUMED.etaC, psi: ASSUMED.psi,
  cooler: c.cooler, throat: c.throat, etaT: ASSUMED.etaT, gasK: GAS.K, backBar: GAS.backBar, airFuel: ASSUMED.airFuel, etaMech: ASSUMED.etaMech, gateBar: c.gateBar,
});

/** Boost of the compressor wheel at a speed of the shaft, bar. */
export const boostAt = (rpm: number): number => (wheelPressureRatio(tipSpeed(CWHEEL.d2, rpm), ASSUMED.psi, ASSUMED.etaC, INLET.K) - 1) * INLET.bar;
/** Heating of the air at a speed of the shaft, K. */
export const heatingAt = (rpm: number): number => (ASSUMED.psi * tipSpeed(CWHEEL.d2, rpm) ** 2) / 1005;

/** Stress at the bore of the compressor wheel, MPa: a flat disc has 0,825·ρ·U²; tapered to the rim it has about 0.6 of that (assumed). */
export const WHEEL_SHARE = 0.6;
export const wheelStress = (U: number): number => (WHEEL_SHARE * 0.825 * 2700 * U * U) / 1e6;

const ring = (R: number, r: number): number => Math.PI * (R * R - r * r);
/** Net push on a wheel along the shaft, N: half of the pressure change happens in the wheel; its back feels it over the whole disc, the blade side half of it, outside the inlet. */
const push = (bar: number, r2: number, r1: number, seal: number): number => 0.1 * 0.5 * bar * (ring(r2, seal) - 0.5 * ring(r2, r1));

export function analyse(cfg: Config): Turbo {
  const m = matchTurbo(turboInput(cfg));
  const T = torqueFromPower(m.powerKw, Math.max(m.rpm, 1));
  const Fc = push(m.boostBar, CWHEEL.r2, CWHEEL.r1, PLATE.bore);
  const Ft = push(m.gasBar - GAS.backBar, TWHEEL.r2, TWHEEL.r1, SHAFT.sealD / 2);
  const Fa = Fc - Ft;
  const volume = (m.airKgS * 287 * INLET.K) / (INLET.bar * 1e5);
  return {
    ...m, cfg, T, tau: shaftTorsionStress(T, SHAFT.neck), sigma: wheelStress(m.tip), Fc, Ft, Fa,
    thrustMpa: Math.abs(Fa) / (THRUST.pads * ring(THRUST.collar, THRUST.bore)),
    journal: tipSpeed(BUSH.d, m.rpm), phi: volume / ((CWHEEL.d2 / 1000) ** 2 * Math.max(m.tip, 1)),
  };
}
export const B0 = analyse(DEFAULT_CONFIG);
export const celsius = (K: number): number => K - 273;

/** Engine speed at which the boost first reaches the wastegate's setting, min⁻¹; null when it never does. */
export function threshold(cfg: Config): number | null {
  for (let n = ENGINE.idle; n <= ENGINE.maxRpm; n += 50) if (matchTurbo(turboInput({ ...cfg, engineRpm: n })).bypass > 0) return n;
  return null;
}

// ------------------------------------------------------------------ The wheels' outlines

/** The edge of the blades: a quarter of an ellipse from the rim (radial) to the axial end. */
export const bladeEdge = (w: { r2: number; z2: number; r1: number; z1: number }, t: number): Pt => [w.r1 + (w.r2 - w.r1) * (1 - Math.sin((t * Math.PI) / 2)), w.z2 + (w.z1 - w.z2) * (1 - Math.cos((t * Math.PI) / 2))];
/** The hub under them, from the rim's back disc to the nose. */
export const hubLine = (w: { r2: number; z1: number; back: number; hub: number }, t: number): Pt => [w.hub + (w.r2 - w.hub) * (1 - Math.sin((t * Math.PI) / 2)), w.back + (w.z1 - w.back) * (1 - Math.cos((t * Math.PI) / 2))];
