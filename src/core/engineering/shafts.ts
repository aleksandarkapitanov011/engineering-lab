/**
 * Round shafts in torsion and bending (elementary beam theory, linear elastic, no notch factors).
 * Units: mm, N·m, MPa, rad. Pure logic.
 */
import { assertFinite, assertInRange, assertNonNegative, assertPositive, nmmToNm, nmToNmm } from './units';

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

/**
 * A shaft on two supports A and B (span L) with one radial force F at distance a from A (b = L − a from B):
 * reactions RA = F·b/L, RB = F·a/L and the largest bending moment, under the force, Mmax = F·a·b/L.
 * @param F N @param a mm @param L mm @returns RA, RB in N, Mmax in N·m
 * @example simplySupportedPointLoad(2000, 40, 120) → RA ≈ 1333 N, RB ≈ 667 N, Mmax ≈ 53.3 N·m
 */
export function simplySupportedPointLoad(F: number, a: number, L: number): { RA: number; RB: number; Mmax: number } {
  assertNonNegative('F', F);
  assertPositive('L', L);
  assertInRange('a', a, 0, L);
  const b = L - a;
  return { RA: (F * b) / L, RB: (F * a) / L, Mmax: nmmToNm((F * a * b) / L) };
}

/**
 * Deflection under the force of a uniform shaft of diameter d on two supports: y = F·a²·b² / (3·E·I·L), mm.
 * @param F N @param a mm @param L mm @param E MPa @param d mm
 */
export function pointLoadDeflection(F: number, a: number, L: number, E: number, d: number): number {
  assertNonNegative('F', F);
  assertPositive('L', L);
  assertInRange('a', a, 0, L);
  assertPositive('E', E);
  const I = (Math.PI * d ** 4) / 64;
  const b = L - a;
  return (F * a * a * b * b) / (3 * E * I * L);
}

/**
 * First critical (whirling) speed of a shaft carrying one mass, from the static deflection y that the weight of
 * that mass would cause: n_cr = (30/π)·√(g / y), min⁻¹ (g = 9810 mm/s²).
 * @example criticalSpeed(0.01) ≈ 9458 min⁻¹
 */
export function criticalSpeed(yStatic: number): number {
  assertPositive('yStatic', yStatic);
  return (30 / Math.PI) * Math.sqrt(9810 / yStatic);
}

/**
 * Smallest solid diameter for bending M and torsion T together (von Mises): d = ∛(32·√(M² + 0.75·T²) / (π·σallow)).
 * @param momentNm N·m @param torqueNm N·m @param sigmaAllow MPa @returns mm
 * @example minShaftDiameterBendingTorsion(56.45, 99.47, 60) ≈ 25.95 mm
 */
export function minShaftDiameterBendingTorsion(momentNm: number, torqueNm: number, sigmaAllow: number): number {
  assertNonNegative('momentNm', momentNm);
  assertNonNegative('torqueNm', torqueNm);
  assertPositive('sigmaAllow', sigmaAllow);
  const Mv = Math.sqrt(nmToNmm(momentNm) ** 2 + 0.75 * nmToNmm(torqueNm) ** 2);
  return Math.cbrt((32 * Mv) / (Math.PI * sigmaAllow));
}
