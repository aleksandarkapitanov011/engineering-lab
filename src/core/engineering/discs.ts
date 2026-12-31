/**
 * Rotating discs: what the speed alone does to a wheel. Elastic flat discs of constant thickness and the average
 * tension that decides when a wheel bursts. Pure functions; mm, kg/m³, min⁻¹, MPa.
 *
 * Imported by its own path, not from the index: every module of the index is part of the fingerprint of the models that
 * ship finished (`scripts/model-sources.mjs`), and they would have to be baked again for formulas they do not use.
 */
import { assertInRange, assertNonNegative, assertPositive, rpmToRadS } from './units';

/** ρ·ω² as a stress per mm² of radius squared, MPa/mm²: density in kg/m³. */
export function spinLoad(rho: number, rpm: number): number {
  assertPositive('rho', rho);
  assertNonNegative('rpm', rpm);
  return rho * rpmToRadS(rpm) ** 2 * 1e-12;
}

/**
 * Hoop and radial stress at radius `r` of a flat disc turning freely, MPa: bore radius `a` (0: no bore), outside `b`.
 * A bore, however small, doubles the hoop stress at the middle.
 * @example spinningDisc(7850, 3000, 0, 250, 0) hoop = radial ≈ 19.9 MPa
 */
export function spinningDisc(rho: number, rpm: number, a: number, b: number, r: number, nu = 0.3): { hoop: number; radial: number } {
  assertNonNegative('a', a);
  assertPositive('b', b);
  assertInRange('r', r, a, b);
  const c = ((3 + nu) / 8) * spinLoad(rho, rpm);
  const bore = a > 0 ? (a * a * b * b) / (r * r) : 0;
  return { hoop: c * (a * a + b * b + bore - ((1 + 3 * nu) / (3 + nu)) * r * r), radial: c * (a * a + b * b - bore - r * r) };
}

/** Growth of the rim's radius of a flat spinning disc, mm (E in MPa). */
export function spinningDiscGrowth(rho: number, rpm: number, a: number, b: number, E: number, nu = 0.3): number {
  return (b * spinningDisc(rho, rpm, a, b, b, nu).hoop) / E;
}

/**
 * Average hoop stress over the section of a turning body, MPa: half of the wheel pulls on the cut with
 * ω²·∫ρ·r²·dA. `inner` and `outer` give the solid between two radii at each z of [z0, z1]; `extra(z)` is what
 * hangs on it there (blades), as ∫r·dm / 2π per mm of length over ρ, mm³. A ductile wheel bursts when this average
 * nears the tensile strength, whatever the peaks are.
 */
export function averageHoopStress(rho: number, rpm: number, z0: number, z1: number, inner: (z: number) => number, outer: (z: number) => number, extra: (z: number) => number = () => 0, n = 400): number {
  let area = 0;
  let pull = 0;
  for (let i = 0; i < n; i++) {
    const z = z0 + ((i + 0.5) / n) * (z1 - z0);
    const [a, b] = [inner(z), outer(z)];
    area += b - a;
    pull += (b ** 3 - a ** 3) / 3 + extra(z);
  }
  return (spinLoad(rho, rpm) * pull) / area;
}

/** Speed at which a stress that grows with the square of the speed reaches a limit. */
export const speedAtStress = (rpm: number, stress: number, limit: number): number => rpm * Math.sqrt(limit / stress);
