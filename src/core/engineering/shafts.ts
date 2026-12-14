/**
 * Round shafts in torsion and bending (elementary beam theory, linear elastic, no notch factors).
 * Units: mm, N·m, MPa, rad. Pure logic.
 */
import { assertFinite, assertNonNegative, assertPositive, nmToNmm } from './units';

/** Polar section modulus of a solid round section: Wp = π·d³/16, mm³. */
export function polarSectionModulus(d: number): number {
  assertPositive('d', d);
  return (Math.PI * d ** 3) / 16;
}

/** Axial section modulus of a solid round section: W = π·d³/32, mm³. */
export function axialSectionModulus(d: number): number {
  assertPositive('d', d);
  return (Math.PI * d ** 3) / 32;
}

/** Polar second moment of area of a solid round section: Ip = π·d⁴/32, mm⁴. */
export function polarMomentOfArea(d: number): number {
  assertPositive('d', d);
  return (Math.PI * d ** 4) / 32;
}

/**
 * Nominal torsional shear stress: τ = T / Wp.
 * @param torqueNm N·m @param d mm @returns MPa.
 * @example shaftTorsionStress(100, 20) ≈ 63.66 MPa
 */
export function shaftTorsionStress(torqueNm: number, d: number): number {
  assertNonNegative('torqueNm', torqueNm);
  return nmToNmm(torqueNm) / polarSectionModulus(d);
}

/**
 * Nominal bending stress: σ = M / W.
 * @param momentNm N·m @param d mm @returns MPa.
 * @example shaftBendingStress(50, 20) ≈ 63.66 MPa
 */
export function shaftBendingStress(momentNm: number, d: number): number {
  assertNonNegative('momentNm', momentNm);
  return nmToNmm(momentNm) / axialSectionModulus(d);
}

/**
 * Equivalent stress for combined bending and torsion (von Mises): σv = √(σ² + 3τ²), MPa.
 */
export function vonMisesBendingTorsion(sigma: number, tau: number): number {
  assertFinite('sigma', sigma);
  assertFinite('tau', tau);
  return Math.sqrt(sigma * sigma + 3 * tau * tau);
}

/**
 * Smallest solid diameter for a torque at an allowable shear stress: d = ∛(16·T / (π·τallow)).
 * @returns mm. Preliminary sizing only: no notches, no bending, no fatigue.
 * @example minShaftDiameterTorsion(100, 40) ≈ 23.35 mm
 */
export function minShaftDiameterTorsion(torqueNm: number, tauAllow: number): number {
  assertPositive('torqueNm', torqueNm);
  assertPositive('tauAllow', tauAllow);
  return Math.cbrt((16 * nmToNmm(torqueNm)) / (Math.PI * tauAllow));
}

/**
 * Angle of twist of a uniform solid shaft: φ = T·L / (G·Ip).
 * @param L length, mm @param G shear modulus, MPa @returns rad.
 */
export function shaftTwistAngle(torqueNm: number, L: number, d: number, G: number): number {
  assertNonNegative('torqueNm', torqueNm);
  assertNonNegative('L', L);
  assertPositive('G', G);
  return (nmToNmm(torqueNm) * L) / (G * polarMomentOfArea(d));
}

/** Safety factor = limit / stress (Infinity for zero stress). */
export function safetyFactor(limit: number, stress: number): number {
  assertPositive('limit', limit);
  assertNonNegative('stress', stress);
  return stress === 0 ? Infinity : limit / stress;
}
