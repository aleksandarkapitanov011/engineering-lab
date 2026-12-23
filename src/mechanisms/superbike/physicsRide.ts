/**
 * Numbers behind notebook pages 18–23 of the superbike: the friction circle of a tyre, leaning by countersteering, the
 * air and petrol of one intake stroke, the pressure wave in the exhaust, the wheel bearings and a tightened bolt.
 * Sizes come from the model; what the model does not have is a usual value for such a bike, named here once.
 */
import * as THREE from 'three';
import { F_ROLL, RAKE_DEG, WHEELBASE } from './params';
import { CYLINDERS, DISPLACEMENT, FRONT_SHARE, G, H_CG, MASS, MU_TYRE, RHO, VALVES } from './physics';
import { COLLECTOR_ON, FRONT_A } from './silencer';

const RAD = Math.PI / 180;

// ------------------------------------------------------------------ the friction circle

/** Braking (or driving) that is left, in g, while the tyres already corner with `side` g. */
export const gripLeft = (side: number): number => Math.sqrt(Math.max(0, MU_TYRE ** 2 - side ** 2));

// ------------------------------------------------------------------ countersteering

/** Sideways acceleration (m/s²) that a steering angle (deg) makes at v km/h, the bike upright. */
export const sideAccel = (steerDeg: number, v: number): number => ((v / 3.6) ** 2 * Math.tan(steerDeg * RAD) * Math.cos(RAKE_DEG * RAD)) / (WHEELBASE / 1000);
/** Torque that leans the bike (N·m) from the tyres pushed sideways under it, and from the front wheel's gyroscope. */
export const leanTorque = (steerDeg: number, v: number): number => MASS * sideAccel(steerDeg, v) * (H_CG / 1000);
/** Front wheel's inertia (kg·m²); the steering turns at `rate` deg/s. */
export const J_WHEEL = 0.5;
export const gyroTorque = (rate: number, v: number): number => J_WHEEL * (v / 3.6 / (F_ROLL / 1000)) * rate * RAD;

/**
 * Going into a turn: the lean grows smoothly to `target` (deg) in `time` s, and the steering angle (deg) that does it,
 * from the balance of a pendulum on two wheels: a = g·tan φ − h·φ″. At first it comes out negative: the other way.
 */
export function turnIn(t: number, v: number, target = 35, time = 0.9): { lean: number; steer: number } {
  const x = Math.min(1, Math.max(0, t / time));
  const phi = target * RAD * x ** 3 * (10 - 15 * x + 6 * x * x);
  const acc = (target * RAD * (60 * x - 180 * x * x + 120 * x ** 3)) / time ** 2;
  const a = G * Math.tan(phi) - ((H_CG / 1000) * acc) / Math.cos(phi);
  return { lean: phi / RAD, steer: Math.atan((a * (WHEELBASE / 1000)) / ((v / 3.6) ** 2 * Math.cos(RAKE_DEG * RAD))) / RAD };
}

// ------------------------------------------------------------------ intake

/** How well the cylinders fill near peak torque, and the air for one part of petrol at full power (14.7 burns all of both). */
export const FILL = 1.08;
export const AFR = 13;
export const AFR_EXACT = 14.7;
/** One cylinder's swept volume (cm³), the air (mg) and the petrol (mg) of one intake stroke at full throttle. */
export const V_CYL = DISPLACEMENT / CYLINDERS;
export const AIR_SHOT = V_CYL * RHO * FILL;
export const FUEL_SHOT = AIR_SHOT / AFR;
/** Air through the engine (l/s) at n min⁻¹, and the time one intake valve is open (ms). */
export const airFlow = (n: number): number => (DISPLACEMENT / 1000) * (n / 120) * FILL;
export const intakeTime = (n: number): number => (VALVES.intake.dur / (6 * n)) * 1000;
/** Petrol at full throttle (l/min). */
export const petrolPerMinute = (n: number): number => (((airFlow(n) * RHO) / AFR) * 60) / 745;
/** Ram air: pressure of the wind at v km/h (Pa) and what part of the atmosphere it adds. */
export const ram = (v: number): number => (RHO * (v / 3.6) ** 2) / 2;
export const ramGain = (v: number): number => ram(v) / 101325;

// ------------------------------------------------------------------ exhaust

/** Hot gas in the pipes: about 900 K, κ = 1.35. */
export const GAS = { T: 900, kappa: 1.35, R: 287 };
export const soundSpeed = (T: number): number => Math.sqrt(GAS.kappa * GAS.R * T);
/** The channel in the head from the valve to the pipe (mm). */
const PORT = 90;
const lengthOf = (pts: THREE.Vector3[]): number => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getLength();
/** From a front exhaust valve down the pipe to where it opens into the rear header (m), along the model's pipes. */
export const PIPE_LENGTH = (PORT + lengthOf(FRONT_A) + lengthOf(COLLECTOR_ON)) / 1000;
/** There and back (s). */
export const waveTime = (length = PIPE_LENGTH): number => (2 * length) / soundSpeed(GAS.T);
/** Crank angle at which the returning wave is back at the valve that let it out. */
export const waveBack = (n: number, length = PIPE_LENGTH): number => VALVES.exhaust.open + 6 * n * waveTime(length);
/** The engine speed at which it comes back in the middle of the overlap (360°). */
export const tunedSpeed = (length = PIPE_LENGTH): number => (360 - VALVES.exhaust.open) / (6 * waveTime(length));

// ------------------------------------------------------------------ wheel bearings

/** A deep-groove ball bearing 6005 (25 × 47 × 12 mm), two in the front wheel: balls, their size, pitch circle, dynamic rating (N). */
export const BALL = { bore: 25, outer: 47, width: 12, balls: 10, d: 6.6, pitch: 36, C: 11200, perWheel: 2 };
/** Load of one bearing on a smooth road (N). */
export const P_BEARING = (MASS * G * FRONT_SHARE) / BALL.perWheel;
/** Life in kilometres that 90 % of the bearings outlast, under `times` the smooth-road load. */
export const lifeKm = (times: number): number => ((BALL.C / (P_BEARING * times)) ** 3 * 1e6 * 2 * Math.PI * (F_ROLL / 1000)) / 1000;
/** The most loaded ball (N), Stribeck's 5/Z, and how fast the cage goes round for one turn of the outer ring. */
export const topBall = (P = P_BEARING): number => (5 * P) / BALL.balls;
export const CAGE = (1 + BALL.d / BALL.pitch) / 2;

// ------------------------------------------------------------------ a tightened bolt

/** An M10×1.5 caliper bolt, class 10.9: pitch, stress area (mm²), length clamped (mm), nut factor, torque (N·m), stiffness of the clamped parts against its own. */
export const BOLT = { d: 10, pitch: 1.5, As: 58, len: 60, K: 0.17, M: 45, E: 210000, Rp: 940, stiffer: 4 };
export const preload = (M: number): number => M / (BOLT.K * (BOLT.d / 1000));
/** The part of the tightening torque that stretches the bolt; the rest goes into friction under the head and in the thread. */
export const USEFUL = BOLT.pitch / (2 * Math.PI * BOLT.K * BOLT.d);
/** Stretch (mm) and stress (MPa) under a force F (N). */
export const stretch = (F: number): number => (F * BOLT.len) / (BOLT.E * BOLT.As);
export const boltStress = (F: number): number => F / BOLT.As;
/** The part of an outside load that the bolt feels. */
export const PHI = 1 / (1 + BOLT.stiffer);
/** Force in the bolt and between the parts (N) with preload F0 when `load` pulls the joint apart. */
export function joint(F0: number, load: number): { bolt: number; clamp: number } {
  const clamp = F0 - (1 - PHI) * load;
  return clamp > 0 ? { bolt: F0 + PHI * load, clamp } : { bolt: load, clamp: 0 };
}
