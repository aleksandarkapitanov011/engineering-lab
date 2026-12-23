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

/**
 * Flow through the gap of a cone poppet lifted off a sharp seat, L/min: Q = Cd · π·d·h·sin α · √(2Δp/ρ)
 * (d seat diameter and h lift in mm, α half angle of the cone, Δp in MPa, ρ in kg/m³). An orifice law: the
 * flow grows with the lift and the root of the pressure drop.
 */
export function poppetFlow(dSeat: number, lift: number, halfAngleDeg: number, dp: number, cd = 0.7, rho = 870): number {
  assertPositive('dSeat', dSeat);
  assertNonNegative('lift', lift);
  assertPositive('halfAngleDeg', halfAngleDeg);
  assertNonNegative('dp', dp);
  const area = Math.PI * dSeat * lift * Math.sin((halfAngleDeg * Math.PI) / 180) * 1e-6; // m²
  return cd * area * Math.sqrt((2 * dp * 1e6) / rho) * 60000;
}

/** Lift a cone poppet needs to pass a flow Q at a pressure drop Δp, mm – the inverse of poppetFlow. */
export function poppetLift(dSeat: number, flowLpm: number, halfAngleDeg: number, dp: number, cd = 0.7, rho = 870): number {
  assertNonNegative('flowLpm', flowLpm);
  assertPositive('dp', dp);
  return (flowLpm / poppetFlow(dSeat, 1, halfAngleDeg, dp, cd, rho));
}
