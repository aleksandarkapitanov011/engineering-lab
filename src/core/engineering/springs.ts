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

/** Solid length of a spring with closed and ground ends: Lc = nTotal · d, mm (EN 13906-1, d = largest wire). */
export function springSolidLength(s: Pick<SpringSpec, 'd' | 'nActive' | 'nTotal'>): number {
  assertPositive('d', s.d);
  return (s.nTotal ?? s.nActive + 2) * s.d;
}

/**
 * Smallest sum of the gaps between the active coils at the largest working length, mm (EN 13906-1, static
 * duty, cold coiled): Sa = (0.0015·D²/d + 0.1·d)·n. Below it the coils touch unevenly and the rate climbs.
 * @example springMinGaps({ d: 4, D: 25, nActive: 7 }) = (0.0015·625/4 + 0.4)·7 = 4.44 mm
 */
export function springMinGaps(s: Pick<SpringSpec, 'd' | 'D' | 'nActive'>): number {
  springIndex(s);
  assertPositive('nActive', s.nActive);
  return ((0.0015 * s.D * s.D) / s.d + 0.1 * s.d) * s.nActive;
}

/** Allowed shear stress of patented cold drawn wire (EN 10270-1) for static duty: τ = 0.5 · Rm, MPa (EN 13906-1). */
export function springStaticAllowable(Rm: number): number {
  assertPositive('Rm', Rm);
  return 0.5 * Rm;
}

/**
 * Deflection at which a compression spring buckles, mm (EN 13906-1):
 * s_K = L0 · 0.5/(1 − G/E) · [1 − √(1 − (1 − G/E)/(0.5 + G/E) · (π·D/(ν·L0))²)].
 * ν is the seating coefficient: 0.5 both ends guided and held square, 0.7 one end square and one on a ball,
 * 1 both ends on balls, 2 one end free. Infinity: the spring cannot buckle at any deflection.
 */
export function springBucklingDeflection(s: Pick<SpringSpec, 'D' | 'L0' | 'G'>, E: number, nu: number): number {
  assertPositive('D', s.D);
  assertPositive('L0', s.L0);
  assertPositive('G', s.G);
  assertPositive('E', E);
  assertPositive('nu', nu);
  const g = s.G / E;
  const arg = 1 - ((1 - g) / (0.5 + g)) * ((Math.PI * s.D) / (nu * s.L0)) ** 2;
  if (arg <= 0) return Infinity;
  return ((s.L0 * 0.5) / (1 - g)) * (1 - Math.sqrt(arg));
}

/**
 * First natural frequency of a spring held at both ends (surge), Hz: f = d / (2π·n·D²) · √(G / (2ρ)),
 * d and D in mm, G in MPa, ρ in kg/m³. A spring excited near it no longer moves as a whole: waves run along the coils.
 * @example springSurgeFrequency({ d: 4, D: 25, nActive: 7, G: 81500 }) ≈ 331 Hz
 */
export function springSurgeFrequency(s: Pick<SpringSpec, 'd' | 'D' | 'nActive' | 'G'>, rho = 7850): number {
  springIndex(s);
  assertPositive('nActive', s.nActive);
  assertPositive('rho', rho);
  return ((s.d / (2 * Math.PI * s.nActive * s.D * s.D)) * 1000) * Math.sqrt((s.G * 1e6) / (2 * rho));
}
