/**
 * Shaft–hub joints with keys and splines: the parallel key sizes of ISO/R 773 (DIN 6885-1), the bearing pressure
 * and shear stress of a key, the key length a torque needs, and for straight-sided splines (ISO 14) the sizes of the
 * light and medium series, the bearing pressure, the shear stress and the force to shift a hub under load.
 * Units: mm, N·m, MPa. Pure logic.
 */
import { assertInRange, assertPositive } from './units';

/** One row of the parallel key table: shaft diameters over…up to, key b × h, depth in the shaft t1 and in the hub t2. */
export interface ParallelKeySize {
  over: number;
  upTo: number;
  b: number;
  h: number;
  t1: number;
  t2: number;
}

/** Parallel keys, ISO/R 773 and DIN 6885-1 (normal form), shaft diameters 6…85 mm. */
export const PARALLEL_KEYS: readonly ParallelKeySize[] = [
  { over: 6, upTo: 8, b: 2, h: 2, t1: 1.2, t2: 1.0 },
  { over: 8, upTo: 10, b: 3, h: 3, t1: 1.8, t2: 1.4 },
  { over: 10, upTo: 12, b: 4, h: 4, t1: 2.5, t2: 1.8 },
  { over: 12, upTo: 17, b: 5, h: 5, t1: 3.0, t2: 2.3 },
  { over: 17, upTo: 22, b: 6, h: 6, t1: 3.5, t2: 2.8 },
  { over: 22, upTo: 30, b: 8, h: 7, t1: 4.0, t2: 3.3 },
  { over: 30, upTo: 38, b: 10, h: 8, t1: 5.0, t2: 3.3 },
  { over: 38, upTo: 44, b: 12, h: 8, t1: 5.0, t2: 3.3 },
  { over: 44, upTo: 50, b: 14, h: 9, t1: 5.5, t2: 3.8 },
  { over: 50, upTo: 58, b: 16, h: 10, t1: 6.0, t2: 4.3 },
  { over: 58, upTo: 65, b: 18, h: 11, t1: 7.0, t2: 4.4 },
  { over: 65, upTo: 75, b: 20, h: 12, t1: 7.5, t2: 4.9 },
  { over: 75, upTo: 85, b: 22, h: 14, t1: 9.0, t2: 5.4 },
];

/**
 * The parallel key for a shaft diameter d (over the lower and up to the upper limit of a row).
 * @example parallelKeyFor(30) → 8 × 7, t1 = 4, t2 = 3.3
 */
export function parallelKeyFor(d: number): ParallelKeySize {
  assertPositive('d', d);
  const row = PARALLEL_KEYS.find((r) => d > r.over && d <= r.upTo);
  if (!row) throw new RangeError(`no parallel key in the table for d = ${d} mm (6 < d ≤ 85)`);
  return row;
}

/**
 * Length of a key that carries load: form A (both ends round) lw = L − b, form B (square ends) lw = L,
 * form C (one end round) lw = L − b/2.
 */
export function keyEffectiveLength(L: number, b: number, form: 'A' | 'B' | 'C'): number {
  assertPositive('L', L);
  assertPositive('b', b);
  const lw = form === 'A' ? L - b : form === 'C' ? L - b / 2 : L;
  if (lw <= 0) throw new RangeError(`key length ${L} too short for width ${b}`);
  return lw;
}

/** Share of the torque the keys carry together: 1 for one key, 0.75 per key for two (they never bear evenly). */
function keyShare(keys: number): number {
  if (keys !== 1 && keys !== 2) throw new RangeError('keys must be 1 or 2');
  return keys === 1 ? 1 : 2 * 0.75;
}

/**
 * Bearing pressure on the flank of a parallel key in the hub, where it is weakest: p = 2·T / (d·(h − t1)·lw·n′),
 * MPa (DIN 6892 method C). The force on the key acts at the shaft surface, F = 2·T / d; n′ = 1 for one key, 1.5
 * for two.
 * @example keyBearingPressure(149.2, 30, 7, 4, 40) ≈ 82.9 MPa
 */
export function keyBearingPressure(torqueNm: number, d: number, h: number, t1: number, lw: number, keys = 1): number {
  assertPositive('torque', torqueNm);
  assertPositive('d', d);
  assertPositive('lw', lw);
  if (!(h > t1 && t1 > 0)) throw new RangeError(`key height ${h} must be more than the shaft depth t1 ${t1}`);
  return (2 * torqueNm * 1000) / (d * (h - t1) * lw * keyShare(keys));
}

/**
 * Shear stress in a parallel key across its width b: τ = 2·T / (d·b·lw), MPa.
 * @example keyShearStress(149.2, 30, 8, 40) ≈ 31.1 MPa
 */
export function keyShearStress(torqueNm: number, d: number, b: number, lw: number, keys = 1): number {
  assertPositive('torque', torqueNm);
  assertPositive('d', d);
  assertPositive('b', b);
  assertPositive('lw', lw);
  return (2 * torqueNm * 1000) / (d * b * lw * keyShare(keys));
}

/**
 * Torsion section modulus of a shaft with one keyway: Wt = π·d³/16 − b·t1·(d − t1)² / (2·d), mm³.
 * @example keyedShaftWt(30, 8, 4) ≈ 4941 mm³ (the plain shaft: 5301)
 */
export function keyedShaftWt(d: number, b: number, t1: number): number {
  assertPositive('d', d);
  return (Math.PI * d ** 3) / 16 - (b * t1 * (d - t1) ** 2) / (2 * d);
}

/**
 * Key length that carries the torque at the allowed pressure: lw = 2·T / (d·(h − t1)·p_allow·n′), mm.
 * Add b for a form A key.
 * @example requiredKeyLength(149.2, 30, 7, 4, 100) ≈ 33.2 mm
 */
export function requiredKeyLength(torqueNm: number, d: number, h: number, t1: number, pAllow: number, keys = 1): number {
  assertPositive('pAllow', pAllow);
  return keyBearingPressure(torqueNm, d, h, t1, 1, keys) / pAllow;
}

/**
 * Bearing pressure on the teeth of a straight-sided spline (ISO 14): p = 2·T / (dm·h′·L·z·φ), MPa, with the mean
 * diameter dm = (D + d)/2, the bearing height h′ = (D − d)/2 − 2·c (c: chamfer of the teeth) and the share φ of
 * teeth that really bear (≈ 0.75).
 * @example splineBearingPressure(149.2, 26, 30, 40, 6, 0.3) ≈ 42.3 MPa
 */
export function splineBearingPressure(torqueNm: number, d: number, D: number, L: number, z: number, chamfer = 0, share = 0.75): number {
  assertPositive('torque', torqueNm);
  assertPositive('L', L);
  assertPositive('z', z);
  assertInRange('share', share, 0.3, 1);
  if (!(D > d && d > 0)) throw new RangeError(`spline: D ${D} must be larger than d ${d}`);
  const hBear = (D - d) / 2 - 2 * chamfer;
  if (hBear <= 0) throw new RangeError('spline chamfers leave no bearing height');
  return (2 * torqueNm * 1000) / (((D + d) / 2) * hBear * L * z * share);
}

/** One straight-sided spline of ISO 14: N splines, minor diameter d, major diameter D and spline width B (mm). */
export interface StraightSplineSize {
  N: number;
  d: number;
  D: number;
  B: number;
}

/** ISO 14:1982, table 1: the light series (d 23 … 112) and the medium series (d 11 … 112), internal centring on d. */
export const STRAIGHT_SPLINES: Readonly<Record<'light' | 'medium', readonly StraightSplineSize[]>> = {
  light: [
    [6, 23, 26, 6], [6, 26, 30, 6], [6, 28, 32, 7], [8, 32, 36, 6], [8, 36, 40, 7], [8, 42, 46, 8], [8, 46, 50, 9],
    [8, 52, 58, 10], [8, 56, 62, 10], [8, 62, 68, 12], [10, 72, 78, 12], [10, 82, 88, 12], [10, 92, 98, 14],
    [10, 102, 108, 16], [10, 112, 120, 18],
  ].map(([N, d, D, B]) => ({ N, d, D, B })),
  medium: [
    [6, 11, 14, 3], [6, 13, 16, 3.5], [6, 16, 20, 4], [6, 18, 22, 5], [6, 21, 25, 5], [6, 23, 28, 6], [6, 26, 32, 6],
    [6, 28, 34, 7], [8, 32, 38, 6], [8, 36, 42, 7], [8, 42, 48, 8], [8, 46, 54, 9], [8, 52, 60, 10], [8, 56, 65, 10],
    [8, 62, 72, 12], [10, 72, 82, 12], [10, 82, 92, 12], [10, 92, 102, 14], [10, 102, 112, 16], [10, 112, 125, 18],
  ].map(([N, d, D, B]) => ({ N, d, D, B })),
};

/** The ISO 14 spline of a series with the minor diameter `d`; throws when the series has none. */
export function straightSplineFor(d: number, series: 'light' | 'medium' = 'medium'): StraightSplineSize {
  const s = STRAIGHT_SPLINES[series].find((r) => r.d === d);
  if (!s) throw new RangeError(`ISO 14 has no ${series} spline with d = ${d} mm`);
  return s;
}

/**
 * Shear stress at the root of the spline teeth: τ = 2·T / (dm·B·L·z·φ), MPa. It is a small fraction of the
 * bearing pressure – splines wear or are crushed on the flanks long before a tooth shears off.
 * @example splineShearStress(420.17, 42, 48, 8, 54, 8) ≈ 7.2 MPa
 */
export function splineShearStress(torqueNm: number, d: number, D: number, B: number, L: number, z: number, share = 0.75): number {
  assertPositive('torque', torqueNm);
  assertPositive('B', B);
  assertPositive('L', L);
  assertInRange('share', share, 0.3, 1);
  if (!(D > d && d > 0)) throw new RangeError(`spline: D ${D} must be larger than d ${d}`);
  return (2 * torqueNm * 1000) / (((D + d) / 2) * B * L * z * share);
}

/**
 * Axial force to slide a hub along its spline while it carries the torque: F = μ·2·T / dm, N – the flank
 * forces press the teeth together and their friction resists the shift.
 * @example splineShiftForce(420.17, 42, 48, 0.12) ≈ 2241 N
 */
export function splineShiftForce(torqueNm: number, d: number, D: number, mu: number): number {
  assertPositive('torque', torqueNm);
  assertInRange('mu', mu, 0.01, 0.5);
  if (!(D > d && d > 0)) throw new RangeError(`spline: D ${D} must be larger than d ${d}`);
  return (mu * 2 * torqueNm * 1000) / ((D + d) / 2);
}
