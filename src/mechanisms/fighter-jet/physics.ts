/**
 * Level flight in numbers. The jet is a representative one of its class, not a particular aircraft: mass, wing area and
 * the two numbers of the drag polar are assumed (rounded); the span is the model's.
 */
import { SPAN } from './params';

export const G = 9.81;
/** Air at sea level, kg/m³. */
export const RHO = 1.225;
/** Mass with half the fuel, kg, and the wing area with the part inside the body, m². */
export const MASS = 14000;
export const WING = 38;
export const WEIGHT = MASS * G;
/** Aspect ratio b²/S; drag polar c_D = C_D0 + c_L² / (π · A · e). */
export const ASPECT = (SPAN / 1000) ** 2 / WING;
export const C_D0 = 0.022;
export const OSWALD = 0.75;

export interface Level {
  /** Lift coefficient needed, drag coefficient, drag = thrust needed (N). */
  cl: number;
  cd: number;
  drag: number;
}

/** Level flight at `v` km/h: the lift equals the weight, the thrust the drag. */
export function level(v: number): Level {
  const q = 0.5 * RHO * (v / 3.6) ** 2;
  const cl = WEIGHT / (q * WING);
  const cd = C_D0 + cl ** 2 / (Math.PI * ASPECT * OSWALD);
  return { cl, cd, drag: q * WING * cd };
}

/** The speed with the least drag, km/h: there the two parts of the drag are equal. */
export const V_BEST = 3.6 * Math.sqrt((2 * WEIGHT) / (RHO * WING * Math.sqrt(C_D0 * Math.PI * ASPECT * OSWALD)));
