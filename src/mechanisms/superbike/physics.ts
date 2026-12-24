/**
 * Riding physics of the superbike for the theory pages (and later the forces panel): engine torque and power,
 * the ratio and road speed of every gear, the tractive force at the rear wheel, the load transfer when
 * accelerating or braking, and the air drag. The geometry comes from the model (params.ts, engine.ts,
 * gearbox.ts); the masses, the torque curve and the drag area are assumed, typical values for a 1100 cm³ V4
 * sports bike – they are not the data of any one maker.
 */
import { BORE_R, CRANK_R } from './engine';
import { CLUTCH_PACK, GEARS } from './gearbox';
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
/** Inertia of both wheels with their tyres and discs (kg·m²), as felt at the rear one (assumed). */
export const J_WHEEL_BOTH = 1.25;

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

// ------------------------------------------------------------------ more parts of the bike (notebook pages 7–11)

/** Wet multi-plate clutch of the model (gearbox.ts): friction plates, μ in oil, friction ring radii (m), springs, reserve. */
export const CLUTCH = { plates: CLUTCH_PACK.friction, mu: 0.14, rIn: CLUTCH_PACK.rIn / 1000, rOut: CLUTCH_PACK.rOut / 1000, springs: 6, reserve: 1.3 };
/** Friction faces (each friction plate rubs on both sides), mean radius (m). */
export const CLUTCH_Z = 2 * CLUTCH.plates;
export const CLUTCH_RM = (CLUTCH.rIn + CLUTCH.rOut) / 2;
/** Torque on the clutch basket at peak engine torque (N·m) and the spring force needed to carry it with reserve (N). */
export const CLUTCH_T = M_PEAK * I_PRIMARY;
export const CLUTCH_F = (CLUTCH.reserve * CLUTCH_T) / (CLUTCH.mu * CLUTCH_Z * CLUTCH_RM);
/** Torque the clutch carries with a clamping force F (N). */
export const clutchTorque = (F: number): number => CLUTCH.mu * F * CLUTCH_Z * CLUTCH_RM;

/**
 * Valve timing of the model (engine.ts: cam lobes of 260° crank, full lift 110° either side of the TDC of the
 * gas exchange), crank degrees from the TDC at the start of the power stroke: the exhaust opens 60° before BDC
 * and closes 20° after TDC, the intake opens 20° before TDC and closes 60° after BDC. Lift in mm.
 */
export const VALVES = {
  intake: { open: 340, dur: 260, lift: 10 },
  exhaust: { open: 120, dur: 260, lift: 10 },
};
/** Valve lift (mm) at crank angle a (deg) for a valve opening at `open` for `dur` degrees. */
export function valveLift(v: { open: number; dur: number; lift: number }, a: number): number {
  const x = ((((a - v.open) % 720) + 720) % 720) / v.dur;
  return x > 1 ? 0 : (v.lift * (1 - Math.cos(2 * Math.PI * x))) / 2;
}
/** Overlap of the two valves round the TDC of the gas exchange (deg). */
export const OVERLAP = VALVES.exhaust.open + VALVES.exhaust.dur - VALVES.intake.open;
/** Highest valve acceleration (m/s²) at engine speed n for that lift law. */
export const valveAccel = (n: number, v = VALVES.intake): number => {
  const t = v.dur / (6 * n);
  return ((v.lift / 1000) / 2) * ((2 * Math.PI) / t) ** 2;
};

/** Chain 520 (pitch, m) and the polygon effect: chain speed varies by 1 − cos(180°/z). */
export const CHAIN_P = 0.015875;
export const polygonEffect = (z: number): number => 1 - Math.cos(Math.PI / z);
/** Chain speed (m/s) at engine speed n in gear k, and the chain pull (N) at peak torque in gear k. */
export const chainSpeed = (n: number, k: number, zF = 15): number => (zF * CHAIN_P * n) / (I_PRIMARY * gearRatio(k) * 60);
export const chainPull = (k: number, zF = 15): number => {
  const r = CHAIN_P / (2 * Math.sin(Math.PI / zF));
  return (M_PEAK * I_PRIMARY * gearRatio(k) * ETA) / r;
};
/** Tensile strength of a road-racing 520 chain (N). */
export const CHAIN_STRENGTH = 42000;

/**
 * Rear suspension (quarter of the bike): sprung mass on the rear wheel, unsprung mass (wheel, tyre, sprocket,
 * half the swingarm), tyre stiffness, spring rate and the linkage ratio (shock travel per wheel travel goes
 * from 1/2.4 at full extension to 1/1.9 at full compression – a rising rate).
 */
export const SUSP = { ms: MASS * (1 - FRONT_SHARE), mu: 22, kt: 200000, ks: 95000, travel: 130, lrTop: 2.4, lrBottom: 1.9 };
/** Linkage ratio (wheel travel per shock travel) at wheel travel s (mm). */
export const linkRatio = (s: number): number => SUSP.lrTop + ((SUSP.lrBottom - SUSP.lrTop) * Math.min(Math.max(s, 0), SUSP.travel)) / SUSP.travel;
/** Wheel rate (N/m) at wheel travel s: spring rate over the ratio squared. */
export const wheelRate = (s: number): number => SUSP.ks / linkRatio(s) ** 2;
/** Static sag (mm) – the bike settles until wheel rate × travel carries its weight (preload ignored). */
export const SAG = (() => {
  let s = 0;
  for (let i = 0; i < 200; i++) s = (SUSP.ms * G * 1000) / wheelRate(s);
  return s;
})();
/** Natural frequency of the sprung mass (Hz) at the sag. */
export const F_NAT = Math.sqrt(wheelRate(SAG) / SUSP.ms) / (2 * Math.PI);

/**
 * Cornering: lean angle for a = v²/R with a tyre of crown radius RT (m): the resultant of weight and
 * centripetal force passes through the contact patch, which moves out onto the side of the tyre, so the bike
 * leans further than atan(v²/gR).
 */
export const TYRE_RT = 0.1;
export const MU_TYRE = 1.2;
/** Lean of the line contact → CG (rad) for v (m/s) on radius R (m). */
export const leanIdeal = (v: number, R: number): number => Math.atan((v * v) / (G * R));
/** Lean of the bike itself (rad): the CG lies on that line with the contact under the tyre crown. */
export function leanBike(v: number, R: number): number {
  const phi0 = leanIdeal(v, R);
  const h = H_CG / 1000;
  let lo = 0;
  let hi = Math.PI / 2;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    const ang = Math.atan2((h - TYRE_RT) * Math.sin(m), TYRE_RT + (h - TYRE_RT) * Math.cos(m));
    if (ang < phi0) lo = m;
    else hi = m;
  }
  return lo;
}
/** Highest cornering speed (m/s) on radius R that the tyres hold. */
export const vCorner = (R: number): number => Math.sqrt(MU_TYRE * G * R);
