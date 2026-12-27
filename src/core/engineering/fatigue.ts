/**
 * Fatigue: the Wöhler (S–N) curve and the endurance limit of a part. Stresses are amplitudes in MPa,
 * lives in load cycles.
 */
import { assertInRange } from './units';

/**
 * Life on the sloped branch of a Wöhler curve (Basquin): N = ND·(σD / σa)^k. At or below the endurance
 * limit σD the part lasts for ever (Infinity).
 * @example wohlerLife(100, 50, 2e6, 3) = 2.5e5
 */
export function wohlerLife(sigmaA: number, sigmaD: number, ND: number, k: number): number {
  assertInRange('sigmaD', sigmaD, 1e-6, 1e5);
  if (sigmaA <= sigmaD) return Infinity;
  return ND * (sigmaD / sigmaA) ** k;
}

/**
 * The amplitude a Wöhler curve allows for N cycles: σD·(ND / N)^(1/k) left of the knee ND, σD right of it,
 * and never more than `sigmaMax` (the static strength).
 * @example wohlerAmplitude(2.5e5, 50, 2e6, 3) = 100
 */
export function wohlerAmplitude(N: number, sigmaD: number, ND: number, k: number, sigmaMax = Infinity): number {
  assertInRange('N', N, 1, 1e15);
  return Math.min(sigmaMax, N >= ND ? sigmaD : sigmaD * (ND / N) ** (1 / k));
}

/**
 * Size factor K2(d) of DIN 743 for bending and torsion: 1 up to 7.5 mm, then
 * 1 − 0.2·lg(d / 7.5) / lg 20, and 0.8 from 150 mm.
 * @example sizeFactor(40) ≈ 0.888
 */
export function sizeFactor(d: number): number {
  assertInRange('d', d, 0.1, 1000);
  if (d <= 7.5) return 1;
  if (d >= 150) return 0.8;
  return 1 - (0.2 * Math.log10(d / 7.5)) / Math.log10(20);
}

/**
 * Surface factor KF of DIN 743 for a normal stress: 1 − 0.22·lg(Rz)·(lg(Rm / 20) − 1), Rz in µm.
 * A rougher surface and a stronger steel lose more.
 * @example surfaceFactor(16, 600) ≈ 0.874 (turned)
 */
export function surfaceFactor(Rz: number, Rm: number): number {
  assertInRange('Rz', Rz, 1, 500);
  assertInRange('Rm', Rm, 100, 2500);
  return 1 - 0.22 * Math.log10(Rz) * (Math.log10(Rm / 20) - 1);
}

/**
 * Endurance limit of a notched part from the material's (a small polished specimen):
 * σD = σW / K with K = βk / K2(d) + 1 / KF − 1 (DIN 743, no surface hardening).
 * @example partEnduranceLimit(275, 2, 0.888, 0.874) ≈ 115 MPa
 */
export function partEnduranceLimit(sigmaW: number, betaK: number, K2: number, KF: number): number {
  assertInRange('betaK', betaK, 1, 10);
  const K = betaK / K2 + 1 / KF - 1;
  return sigmaW / K;
}

/**
 * Mean stress correction after Goodman: the amplitude allowed with a mean stress σm is σA = σD·(1 − σm / Rm).
 * @example goodmanAmplitude(100, 300, 600) = 50
 */
export function goodmanAmplitude(sigmaD: number, sigmaM: number, Rm: number): number {
  return Math.max(0, sigmaD * (1 - Math.max(0, sigmaM) / Rm));
}
