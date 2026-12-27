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
 * A shaft on two supports A and B (span L) with one radial force F on an overhang, c beyond B: the support next to
 * the force carries more than the force, RB = F·(L + c)/L, the far one is pulled the other way, RA = F·c/L, and the
 * largest bending moment is over support B, Mmax = F·c.
 * @param F N @param c mm @param L mm @returns RA (acting against F), RB in N, Mmax in N·m
 * @example overhungPointLoad(3000, 60, 100) → RA = 1800 N, RB = 4800 N, Mmax = 180 N·m
 */
export function overhungPointLoad(F: number, c: number, L: number): { RA: number; RB: number; Mmax: number } {
  assertNonNegative('F', F);
  assertNonNegative('c', c);
  assertPositive('L', L);
  return { RA: (F * c) / L, RB: (F * (L + c)) / L, Mmax: nmmToNm(F * c) };
}

/**
 * Elastic line of a uniform shaft of diameter d with a force F on an overhang c beyond support B (span L, rigid
 * supports): the deflection under the force y = F·c²·(L + c) / (3·E·I) and the slopes at the supports, which the
 * bearings must allow: θA = F·c·L / (6·E·I), θB = F·c·L / (3·E·I).
 * @param F N @param c mm @param L mm @param E MPa @param d mm @returns y in mm, slopes in rad
 */
export function overhangDeflection(F: number, c: number, L: number, E: number, d: number): { y: number; slopeA: number; slopeB: number } {
  assertNonNegative('F', F);
  assertNonNegative('c', c);
  assertPositive('L', L);
  assertPositive('E', E);
  assertPositive('d', d);
  const EI = (E * Math.PI * d ** 4) / 64;
  return { y: (F * c * c * (L + c)) / (3 * EI), slopeA: (F * c * L) / (6 * EI), slopeB: (F * c * L) / (3 * EI) };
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
 * Elastic line of a uniform shaft of diameter d on two supports (span L) with a force F at a from A: the deflection
 * at x (mm from A; 0 ≤ x ≤ L), y = F·b·x·(L² − b² − x²) / (6·E·I·L) left of the force and the mirror image right of
 * it. Outside the supports the line goes on straight with the slope at the support (an unloaded overhang).
 * @param F N @param a mm @param L mm @param E MPa @param d mm @returns mm
 * @example pointLoadDeflectionAt(2000, 40, 120, 210000, 35, 40) = pointLoadDeflection(2000, 40, 120, 210000, 35)
 */
export function pointLoadDeflectionAt(F: number, a: number, L: number, E: number, d: number, x: number): number {
  assertNonNegative('F', F);
  assertPositive('L', L);
  assertInRange('a', a, 0, L);
  assertPositive('E', E);
  const I = (Math.PI * d ** 4) / 64;
  const b = L - a;
  const slopes = pointLoadSlopes(F, a, L, E, d);
  if (x < 0) return slopes.A * x; // the overhangs bend the other way
  if (x > L) return -slopes.B * (x - L);
  if (x <= a) return (F * b * x * (L * L - b * b - x * x)) / (6 * E * I * L);
  const u = L - x;
  return (F * a * u * (L * L - a * a - u * u)) / (6 * E * I * L);
}

/**
 * Slopes of the elastic line at the supports (rad), which the bearings must allow:
 * θA = F·b·(L² − b²) / (6·E·I·L), θB = F·a·(L² − a²) / (6·E·I·L).
 * @example pointLoadSlopes(2000, 40, 120, 210000, 35) → A ≈ 1.149e-4, B ≈ 0.919e-4 rad
 */
export function pointLoadSlopes(F: number, a: number, L: number, E: number, d: number): { A: number; B: number } {
  assertNonNegative('F', F);
  assertPositive('L', L);
  assertInRange('a', a, 0, L);
  assertPositive('E', E);
  const I = (Math.PI * d ** 4) / 64;
  const b = L - a;
  return { A: (F * b * (L * L - b * b)) / (6 * E * I * L), B: (F * a * (L * L - a * a)) / (6 * E * I * L) };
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

/**
 * Contact pressure of an interference fit of a ring on a solid shaft of the same material (thick-walled cylinders,
 * plane stress): p = E·δ / (2·d) · (1 − (d/D)²), with δ the diametral interference (mm), d the fit diameter and D the
 * outside diameter of the ring. A negative δ (clearance) gives no pressure.
 */
export function shrinkFitPressure(delta: number, d: number, D: number, E = 210000): number {
  assertFinite('delta', delta);
  assertPositive('d', d);
  if (!(D > d)) throw new RangeError(`the ring must be thicker than the bore: D ${D} > d ${d}`);
  return delta <= 0 ? 0 : ((E * delta) / (2 * d)) * (1 - (d / D) ** 2);
}

/** Force to press a ring of length L on a shaft d against the fit pressure p with the friction μ: F = μ·p·π·d·L, N. */
export function pressFitForce(p: number, d: number, L: number, mu = 0.15): number {
  assertNonNegative('p', p);
  assertPositive('d', d);
  assertPositive('L', L);
  assertNonNegative('mu', mu);
  return mu * p * Math.PI * d * L;
}
