/**
 * Riding physics of the superbike for the theory pages (and later the forces panel): engine torque and power,
 * the ratio and road speed of every gear, the tractive force at the rear wheel, the load transfer when
 * accelerating or braking, and the air drag. The geometry comes from the model (params.ts, engine.ts,
 * gearbox.ts); the masses, the torque curve and the drag area are assumed, typical values for a 1100 cm³ V4
 * sports bike – they are not the data of any one maker.
 */
import { BORE_R, CRANK_R } from './engine';
import { GEARS } from './gearbox';
import { I_FINAL, I_PRIMARY, R_TYRE, WHEELBASE } from './params';

export const G = 9.81;

/** Bore and stroke (mm), number of cylinders, swept volume (cm³). */
export const BORE = 2 * BORE_R;
export const STROKE = 2 * CRANK_R;
export const CYLINDERS = 4;
export const DISPLACEMENT = ((Math.PI / 4) * BORE * BORE * STROKE * CYLINDERS) / 1000;

/** Usable speed range of the engine (min⁻¹) and the peak of its torque curve. */
export const N_MIN = 4000;
export const N_RED = 14000;
export const N_PEAK_TORQUE = 9500;
export const M_PEAK = 124;

/** Assumed torque curve (N·m): flat and wide, ≈ 124 N·m at 9500 min⁻¹, ≈ 116 N·m at 6000 and 13000. */
export function torque(n: number): number {
  const x = (n - N_PEAK_TORQUE) / 3500;
  return M_PEAK - 8 * x * x;
}

/** Engine power (W) at n min⁻¹. */
export const power = (n: number): number => (torque(n) * n * Math.PI) / 30;

/** Peak power (W) and its speed, searched over the usable range. */
export const PEAK = (() => {
  let best = { n: N_MIN, p: 0 };
  for (let n = N_MIN; n <= N_RED; n += 50) if (power(n) > best.p) best = { n, p: power(n) };
  return best;
})();

/** Efficiency of the drive from the crank to the tyre: primary 0.98 · gearbox 0.98 · chain 0.96. */
export const ETA = 0.92;
/** Dynamic rolling radius of the rear tyre (m). */
export const R_DYN = R_TYRE / 1000;

/** Ratio of gear k (0 = 1st … 5 = 6th) alone, and from the crank to the rear wheel. */
export const gearRatio = (k: number): number => GEARS[k].z2 / GEARS[k].z1;
export const totalRatio = (k: number): number => I_PRIMARY * gearRatio(k) * I_FINAL;

/** Road speed (km/h) at n min⁻¹ in gear k. */
export const speedKmh = (n: number, k: number): number => (((n / totalRatio(k)) * 2 * Math.PI * R_DYN) / 60) * 3.6;
/** Engine speed (min⁻¹) at v km/h in gear k. */
export const rpmAt = (v: number, k: number): number => (v / 3.6 / (2 * Math.PI * R_DYN)) * 60 * totalRatio(k);

/** Tractive force (N) of the rear tyre at n min⁻¹ in gear k: F = M·i·η / r. */
export const tractive = (n: number, k: number): number => (torque(n) * totalRatio(k) * ETA) / R_DYN;

/** Bike with rider (kg), height of their centre of gravity (mm) and its distance in front of the rear axle (mm). */
export const MASS = 275;
export const H_CG = 600;
export const FRONT_SHARE = 0.52;
export const B_CG = FRONT_SHARE * WHEELBASE;

/** Acceleration (in g) at which the front wheel lifts, and the deceleration at which the rear one does. */
export const WHEELIE_G = B_CG / H_CG;
export const STOPPIE_G = (WHEELIE_G * (WHEELBASE - B_CG)) / B_CG;
/** Tractive force (N) at which the front wheel lifts. */
export const WHEELIE_F = MASS * G * WHEELIE_G;

/** Wheel loads (N) at the acceleration a (in g; negative = braking). */
export function wheelLoads(a: number): { front: number; rear: number; transfer: number } {
  const W = MASS * G;
  const transfer = (W * a * H_CG) / WHEELBASE;
  return { front: (W * B_CG) / WHEELBASE - transfer, rear: (W * (WHEELBASE - B_CG)) / WHEELBASE + transfer, transfer };
}

/** Air: density (kg/m³), drag area c·A of a rider tucked in (m²), rolling resistance coefficient. */
export const RHO = 1.2;
export const CDA = 0.32;
export const C_ROLL = 0.015;

/** Power (W) needed to hold v km/h on the level: air drag + rolling resistance. */
export function powerNeeded(v: number): number {
  const s = v / 3.6;
  return 0.5 * RHO * CDA * s * s * s + C_ROLL * MASS * G * s;
}

/** Power (W) at the tyre at v km/h in gear k (0 outside the usable engine speeds). */
export function powerAtWheel(v: number, k: number): number {
  const n = rpmAt(v, k);
  return n < N_MIN || n > N_RED ? 0 : power(n) * ETA;
}

/** Top speed (km/h) in 6th at the rev limiter, and the speed the peak power alone could hold. */
export const V_REV = speedKmh(N_RED, GEARS.length - 1);
export const V_POWER = (() => {
  let lo = 0;
  let hi = 500;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (powerNeeded(m) < PEAK.p * ETA) lo = m;
    else hi = m;
  }
  return lo;
})();
