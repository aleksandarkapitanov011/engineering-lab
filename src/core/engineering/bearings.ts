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

/**
 * What is wrong with the ball geometry of a bearing spec (empty when it is absent or consistent):
 * a ball bearing, a whole number of at least 3 balls, the pitch circle between bore and outside
 * diameter, balls inside the ring section and not overlapping on the pitch circle, a named source.
 */
export function bearingGeometryProblems(spec: BearingSpec): string[] {
  const b = spec.balls;
  if (!b) return [];
  const out: string[] = [];
  const at = `bearing ${spec.designation}`;
  if (spec.kind !== 'ball') out.push(`${at}: balls are given for a ${spec.kind} bearing`);
  if (!Number.isInteger(b.count) || b.count < 3) out.push(`${at}: ball count ${b.count} must be a whole number of at least 3`);
  for (const [key, v] of [['diameter', b.diameter], ['pitchDiameter', b.pitchDiameter]] as const) {
    if (!(Number.isFinite(v) && v > 0)) out.push(`${at}: ${key} must be a positive number`);
  }
  if (!b.source?.trim()) out.push(`${at}: name the source of the ball geometry`);
  if (out.length) return out;
  if (!(b.pitchDiameter > spec.d && b.pitchDiameter < spec.D)) {
    out.push(`${at}: pitch diameter ${b.pitchDiameter} must lie between d ${spec.d} and D ${spec.D}`);
  }
  if (b.diameter >= (spec.D - spec.d) / 2) out.push(`${at}: ball ${b.diameter} does not fit in the ring section ${(spec.D - spec.d) / 2}`);
  if (b.diameter >= spec.B) out.push(`${at}: ball ${b.diameter} is not narrower than the width ${spec.B}`);
  // Neighbouring ball centres are a chord Dpw·sin(π/Z) apart; the balls touch when that equals Dw.
  const chord = b.pitchDiameter * Math.sin(Math.PI / b.count);
  if (chord <= b.diameter) out.push(`${at}: ${b.count} balls of ${b.diameter} overlap on the pitch circle (centre spacing ${chord.toFixed(2)})`);
  return out;
}
