/**
 * The car on the road in numbers. A representative car of the class, not a particular one: the mass is the published
 * minimum with the driver (768 kg) and some fuel; downforce area and grip of the tyres are assumed (rounded).
 */
import { R_TYRE } from './params';

export const G = 9.81;
/** Air at sea level, kg/m³. */
export const RHO = 1.225;
/** kg, with driver and about 30 kg of fuel. */
export const MASS = 800;
export const WEIGHT = MASS * G;
/** Downforce coefficient times area, m², wings set for a corner. */
export const CL_A = 3.5;
/** Grip: largest sideways force over the force that presses the tyres onto the road. */
export const MU = 1.7;

/** Road speed (km/h) at a speed of the wheels (min⁻¹), rolling without slip, and back. */
export const kmh = (rpm: number): number => (rpm * 2 * Math.PI * R_TYRE * 60) / 1e6;
export const wheelRpm = (v: number): number => (v * 1e6) / (2 * Math.PI * R_TYRE * 60);
export const TOP_SPEED = 340;

/** Downforce (N) at `v` km/h: it grows with the square of the speed. */
export const downforce = (v: number): number => 0.5 * RHO * (v / 3.6) ** 2 * CL_A;
/** The speed (km/h) at which the downforce equals the weight. */
export const V_WEIGHT = 3.6 * Math.sqrt((2 * WEIGHT) / (RHO * CL_A));

/** Sideways acceleration (in g) the tyres can hold at `v` km/h. */
export const sideways = (v: number, wings = true): number => (MU * (WEIGHT + (wings ? downforce(v) : 0))) / WEIGHT;
/** The fastest a corner of radius `r` (m) can be taken, km/h: m·v²/r = μ·(m·g + F). */
export function corner(r: number, wings = true): number {
  const k = wings ? (MU * RHO * CL_A) / (2 * MASS) : 0;
  // Above this radius the downforce grows as fast as the force needed: grip no longer sets the limit.
  return k * r >= 1 ? Infinity : 3.6 * Math.sqrt((MU * G) / (1 / r - k));
}
