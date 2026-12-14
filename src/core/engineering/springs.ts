/**
 * Cylindrical helical compression springs of round wire (classic theory, EN 13906-1 notation).
 * Units: mm, N, MPa. Pure logic.
 */
import { assertNonNegative, assertPositive } from './units';
import type { SpringSpec } from './specs';

/** Spring index w = D / d. Practical range 4 … 20. */
export function springIndex(s: Pick<SpringSpec, 'd' | 'D'>): number {
  assertPositive('d', s.d);
  assertPositive('D', s.D);
  if (s.D <= s.d) throw new RangeError(`D must be > d, got D=${s.D}, d=${s.d}`);
  return s.D / s.d;
}

/**
 * Spring rate R = G·d⁴ / (8·D³·n), N/mm.
 * @example springRate({ d: 2, D: 16, nActive: 10, G: 81500 }) ≈ 3.98 N/mm
 */
export function springRate(s: Pick<SpringSpec, 'd' | 'D' | 'nActive' | 'G'>): number {
  springIndex(s);
  assertPositive('nActive', s.nActive);
  assertPositive('G', s.G);
  return (s.G * s.d ** 4) / (8 * s.D ** 3 * s.nActive);
}

/** Stress correction factor k of Bergsträsser (EN 13906-1): k = (w + 0.5) / (w − 0.75). */
export function bergstrasserFactor(w: number): number {
  assertPositive('w', w);
  if (w <= 0.75) throw new RangeError(`w must be > 0.75, got ${w}`);
  return (w + 0.5) / (w - 0.75);
}

/**
 * Shear stress in the wire for an axial force F: τ = k · 8·F·D / (π·d³), MPa (k = 1 gives the uncorrected
 * stress used for static checks).
 */
export function springStress(s: Pick<SpringSpec, 'd' | 'D'>, F: number, corrected = true): number {
  assertNonNegative('F', F);
  const w = springIndex(s);
  const k = corrected ? bergstrasserFactor(w) : 1;
  return (k * 8 * F * s.D) / (Math.PI * s.d ** 3);
}

/** Force at a deflection: F = R·s, N. Throws when the spring would be compressed past solid length. */
export function springForce(s: SpringSpec, deflection: number): number {
  assertNonNegative('deflection', deflection);
  const solid = (s.nTotal ?? s.nActive + 2) * s.d;
  if (s.L0 - deflection < solid) throw new RangeError(`deflection ${deflection} mm goes past solid length ${solid} mm`);
  return springRate(s) * deflection;
}
