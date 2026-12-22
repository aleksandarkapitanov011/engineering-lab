/**
 * Hydrostatics and simple hydraulic actuators (Pascal's law, continuity). Incompressible fluid, no losses.
 * Units: MPa (in code), mm, mm², N, L/min, kW. Pure logic.
 */
import { assertNonNegative, assertPositive, lpmToMm3s } from './units';

/** Piston area A = π·d²/4, mm². */
export function pistonArea(d: number): number {
  assertPositive('d', d);
  return (Math.PI * d * d) / 4;
}

/** Annulus (rod side) area A = π·(D² − d²)/4, mm². */
export function annulusArea(D: number, dRod: number): number {
  assertPositive('D', D);
  assertNonNegative('dRod', dRod);
  if (dRod >= D) throw new RangeError(`dRod must be < D, got ${dRod} >= ${D}`);
  return (Math.PI * (D * D - dRod * dRod)) / 4;
}

/** Pressure p = F / A, MPa (F in N, A in mm²). */
export function pressureFromForce(F: number, area: number): number {
  assertNonNegative('F', F);
  assertPositive('area', area);
  return F / area;
}

/** Force F = p·A, N (p in MPa, A in mm²). */
export function forceFromPressure(p: number, area: number): number {
  assertNonNegative('p', p);
  assertPositive('area', area);
  return p * area;
}

/**
 * Force on a slave piston from a force on a master piston (Pascal): F₂ = F₁ · A₂ / A₁.
 * @example pascalForce(100, 12.7, 38) ≈ 895 N (brake master Ø12.7, caliper piston Ø38)
 */
export function pascalForce(F1: number, dMaster: number, dSlave: number): number {
  return forceFromPressure(pressureFromForce(F1, pistonArea(dMaster)), pistonArea(dSlave));
}

/** Piston speed v = Q / A, m/s (Q in L/min, A in mm²). */
export function pistonSpeed(flowLpm: number, area: number): number {
  assertNonNegative('flowLpm', flowLpm);
  assertPositive('area', area);
  return lpmToMm3s(flowLpm) / area / 1000;
}

/** Hydraulic power P = p·Q, kW (p in MPa, Q in L/min): P[kW] = p·Q / 60. */
export function hydraulicPowerKw(p: number, flowLpm: number): number {
  assertNonNegative('p', p);
  assertNonNegative('flowLpm', flowLpm);
  return (p * flowLpm) / 60;
}
