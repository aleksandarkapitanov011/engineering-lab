/**
 * Rolling bearing basic rating life (ISO 281, basic form without the a_ISO and a1 factors).
 * Units: N, rpm, h. Pure logic.
 */
import { assertNonNegative, assertPositive } from './units';
import type { BearingSpec } from './specs';

/** Life exponent p of ISO 281: 3 for ball bearings, 10/3 for roller bearings. */
export const lifeExponent = (kind: BearingSpec['kind']): number => (kind === 'ball' ? 3 : 10 / 3);

/**
 * Basic rating life in millions of revolutions: L10 = (C / P)^p.
 * @param C basic dynamic load rating, N @param P equivalent dynamic load, N
 * @example bearingL10(10000, 1000, 'ball') = 1000
 */
export function bearingL10(C: number, P: number, kind: BearingSpec['kind']): number {
  assertPositive('C', C);
  assertPositive('P', P);
  return (C / P) ** lifeExponent(kind);
}

/**
 * Basic rating life in operating hours: L10h = 10⁶ / (60·n) · L10.
 * @example bearingL10h(10000, 1000, 'ball', 1000) ≈ 16 667 h
 */
export function bearingL10h(C: number, P: number, kind: BearingSpec['kind'], rpm: number): number {
  assertPositive('rpm', rpm);
  return (1e6 / (60 * rpm)) * bearingL10(C, P, kind);
}

/**
 * Equivalent dynamic load P = X·Fr + Y·Fa, N. X and Y come from the bearing catalogue for the actual Fa/Fr
 * ratio; for a pure radial load X = 1, Y = 0.
 */
export function equivalentLoad(Fr: number, Fa: number, X = 1, Y = 0): number {
  assertNonNegative('Fr', Fr);
  assertNonNegative('Fa', Fa);
  assertNonNegative('X', X);
  assertNonNegative('Y', Y);
  return X * Fr + Y * Fa;
}

/** Static safety factor s0 = C0 / P0. */
export function staticSafety(C0: number, P0: number): number {
  assertPositive('C0', C0);
  assertPositive('P0', P0);
  return C0 / P0;
}
