/**
 * Flight in numbers for the notebook: the jet of physics.ts (mass, wing area, drag polar) seen by simple textbook
 * formulas. Assumed, usual for the class: how the lift grows with the angle, what the flaps add, the angle of the stall,
 * the jet's inertia, the drag on the runway and of the parachute, the friction of the tyres. Everything else is calculated.
 */
import { REHEAT, DRY } from '../cycle';
import { LANDING } from '../landing';
import { SPAN } from '../params';
import { ASPECT, C_D0, G, MASS, OSWALD, RHO, WEIGHT, WING, level } from '../physics';
import { HINGES } from '../surfaces';

export const rad = Math.PI / 180;
const ms = (kmh: number): number => kmh / 3.6;

// ------------------------------------------------------------------------------------------------------------- lift

/** Air that the wing takes hold of in a second (kg/s: a round stream as wide as the span), and how fast it leaves downwards (m/s). */
export const caught = (v: number): number => RHO * ms(v) * (Math.PI / 4) * (SPAN / 1000) ** 2;
export const downwash = (v: number): number => WEIGHT / caught(v);

/**
 * Lift coefficient at an angle of attack (degrees), after Polhamus: the flow along the wing and, at large angles, the
 * vortices off its sharp roots. The two factors are assumed; together they give 0.055 a degree at small angles.
 */
const [K_FLOW, K_VORTEX] = [3.15, 1.8];
export const flowLift = (a: number): number => K_FLOW * Math.sin(a * rad) * Math.cos(a * rad) ** 2;
export const vortexLift = (a: number): number => Math.sign(a) * K_VORTEX * Math.cos(a * rad) * Math.sin(a * rad) ** 2;
/** The angle at which the flow breaks away, with the vortices and without them. */
export const STALL = { vortices: 26, plain: 16 };
/** Lift after the break: it falls off within some degrees (drawn, not calculated). */
export function lift(a: number, vortices = true): number {
  const at = vortices ? STALL.vortices : STALL.plain;
  const f = (x: number): number => flowLift(x) + (vortices ? vortexLift(x) : 0);
  return a <= at ? f(a) : f(at) * (0.72 + 0.28 * Math.exp(-(((a - at) / 4) ** 2)));
}
export const CL_MAX = lift(STALL.vortices);
/** Flaps and slats out. */
export const FLAP_LIFT = 0.3;
export const CL_FLAPS = CL_MAX + FLAP_LIFT;
/** The slowest level flight, km/h. */
export const stallSpeed = (mass = MASS, cl = CL_MAX): number => 3.6 * Math.sqrt((2 * mass * G) / (RHO * WING * cl));
/** The angle of attack for a lift coefficient, degrees. */
export function angleFor(cl: number): number {
  let [a, b] = [0, STALL.vortices];
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (lift(m) < cl) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

// ------------------------------------------------------------------------------------------------------------- drag

/** The two parts of the drag in level flight, N: of the shape and of the vortices. */
export function dragParts(v: number): { shape: number; vortices: number; sum: number } {
  const q = 0.5 * RHO * ms(v) ** 2;
  const shape = q * WING * C_D0;
  const sum = level(v).drag;
  return { shape, vortices: sum - shape, sum };
}
/** Most lift for a newton of drag. */
export const BEST_GLIDE = Math.sqrt((Math.PI * ASPECT * OSWALD) / (4 * C_D0));

// -------------------------------------------------------------------------------------------------------- stability

/** Moment of inertia about the wings' axis, kg·m² (radius of inertia 3.2 m), mean chord, m, and the damping, 1/s. */
const INERTIA = MASS * 3.2 ** 2;
export const CHORD = (WING * 1000) / SPAN;
const DAMPING = 1.2;
/**
 * After a gust of `a0` degrees: the angle left after t seconds at `v` km/h. `margin`: how far the point where the added lift acts
 * lies behind the centre of gravity, in chords (< 0: ahead of it).
 */
export function gust(t: number, margin: number, a0 = 3, v = 700): number {
  const k = (0.5 * RHO * ms(v) ** 2 * WING * CHORD * K_FLOW * margin) / INERTIA;
  const d = DAMPING / 2;
  const w2 = k - d * d;
  if (w2 > 0) {
    const w = Math.sqrt(w2);
    return a0 * Math.exp(-d * t) * (Math.cos(w * t) + (d / w) * Math.sin(w * t));
  }
  const w = Math.sqrt(-w2);
  return a0 * Math.exp(-d * t) * (Math.cosh(w * t) + (d / w) * Math.sinh(w * t));
}
/** Seconds in which the angle doubles. */
export function doubling(margin: number, v = 700): number {
  let t = 0;
  while (gust(t, margin, 1, v) < 2 && t < 20) t += 0.01;
  return t;
}
export const MARGIN = 0.05;

// ------------------------------------------------------------------------------------------------------------- turn

/** A level turn at `v` km/h that presses the pilot with n times the weight. */
export function turning(v: number, n: number): { bank: number; radius: number; rate: number; cl: number } {
  const u = ms(v);
  const side = G * Math.sqrt(n * n - 1);
  return { bank: Math.acos(1 / n) / rad, radius: u ** 2 / side, rate: side / u / rad, cl: n * level(v).cl };
}
/** Load factor the wing can still give at a speed; what the structure is made for. */
export const wingLimit = (v: number): number => CL_MAX / level(v).cl;
export const N_MAX = 9;
/** The slowest speed at which the wing gives N_MAX. */
export const CORNER = stallSpeed() * Math.sqrt(N_MAX);

// ---------------------------------------------------------------------------------------------- take-off and landing

/** Part of the engines' thrust on the bench left once they are in the jet; rolling and braking friction of the tyres. */
export const INSTALLED = 0.92;
export const ROLLING = 0.025;
export const BRAKING = 0.3;
/** Drag coefficient on the runway: legs, flaps and doors out; with the air brakes too. Lift while all wheels roll. */
export const CD_RUN = C_D0 + 0.05;
export const CD_BRAKES = CD_RUN + 0.03;
export const CL_RUN = 0.3;
/** Drag coefficient times area of the braking parachute, m². */
export const CHUTE = 9;
export const V_LIFT_OFF = 1.15 * stallSpeed(MASS, CL_FLAPS);

export interface Run {
  t: number;
  x: number;
  /** m/s */
  v: number;
}
/** The run before lift-off, every 0.05 s. */
export function takeOff(reheat: boolean): Run[] {
  const thrust = 2 * INSTALLED * (reheat ? REHEAT : DRY).thrust;
  const out: Run[] = [{ t: 0, x: 0, v: 0 }];
  let [t, x, v] = [0, 0, 0];
  const dt = 0.01;
  for (let i = 1; v < V_LIFT_OFF / 3.6; i++) {
    const q = 0.5 * RHO * v * v * WING;
    v += ((thrust - q * CD_RUN - ROLLING * (WEIGHT - q * CL_RUN)) / MASS) * dt;
    x += v * dt;
    t += dt;
    if (i % 5 === 0) out.push({ t, x, v });
  }
  out.push({ t, x, v });
  return out;
}
export type Taker = 'air' | 'chute' | 'brakes';
/** The run after touch-down, every 0.1 s, and the energy (MJ) that the air, the parachute and the wheel brakes have taken. */
export function landingRun(chute: boolean): (Run & Record<Taker, number>)[] {
  const m = LANDING.mass;
  let [t, x, v] = [0, 0, LANDING.speed / 3.6];
  const took = { air: 0, chute: 0, brakes: 0 };
  const out = [{ t, x, v, ...took }];
  const dt = 0.01;
  for (let i = 1; v > 0.5; i++) {
    const q = 0.5 * RHO * v * v;
    // The nose comes down first; the parachute opens after 1.5 s, the wheels brake from 2.5 s on.
    const force = { air: q * WING * CD_BRAKES, chute: chute && t > 1.5 ? q * CHUTE : 0, brakes: (t > 2.5 ? BRAKING : ROLLING) * Math.max(0, m * G - q * WING * CL_RUN) };
    for (const k of Object.keys(took) as Taker[]) took[k] += (force[k] * v * dt) / 1e6;
    v -= ((force.air + force.chute + force.brakes) / m) * dt;
    x += v * dt;
    t += dt;
    if (i % 10 === 0) out.push({ t, x, v, ...took });
  }
  out.push({ t, x, v: 0, ...took });
  return out;
}

// ------------------------------------------------------------------------------------------------------------- Mach

/** Speed of sound, m/s, at a temperature in K; at sea level and at 11 km (standard air). */
export const sound = (t: number): number => Math.sqrt(1.4 * 287 * t);
export const SOUND = { low: sound(288.15), high: sound(216.65) };
/** How far the leading edge leans back, degrees (the slat's hinge runs along it). */
export const SWEEP = Math.atan2(HINGES.slat[0][0] - HINGES.slat[1][0], HINGES.slat[1][2] - HINGES.slat[0][2]) / rad;
/** Half the angle of the cone behind a body faster than sound, degrees. */
export const machAngle = (m: number): number => Math.asin(1 / m) / rad;
