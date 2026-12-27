/**
 * Interference fits (press and shrink fits of a hub on a shaft): the ISO 286 limits of the usual shaft and hole
 * zones, the interference of a fit, the loss of interference when the surface peaks are smoothed, the contact
 * pressure of two thick-walled cylinders (Lamé), the stresses in the hub and the shaft, the torque and the axial
 * force the fit holds by friction, the press-in force and the temperature to heat the hub to for a shrink fit.
 * Units: mm, µm for limits and interference, N, N·m, MPa, °C. Pure logic.
 *
 * The cylinders are elastic, long (plane stress) and of the same length; the pressure is uniform along the seat. In
 * a real hub it peaks at the edges, where the shaft is notched – the lesson says so. The smoothing follows
 * DIN 7190-1 (2017): 0.4 × the sum of the mean peak-to-valley heights Rz; older editions used 0.8.
 */
import { assertFinite, assertNonNegative, assertPositive } from './units';

/** Shaft zones of ISO 286 that the fits use, from the transition k to the heavy interference u. */
export type ShaftZone = 'k' | 'n' | 'p' | 'r' | 's' | 'u';

/** Limits of a zone (µm above the nominal size): lower and upper deviation. */
export interface Limits {
  lower: number;
  upper: number;
}

/** Ranges of nominal size this table covers: over the first value up to and including the second, mm. */
const RANGES: [number, number][] = [
  [30, 40],
  [40, 50],
  [50, 65],
  [65, 80],
];
/** Standard tolerance grades IT6 and IT7 (ISO 286-1), µm, per range. */
const IT: Record<6 | 7, number[]> = { 6: [16, 16, 19, 19], 7: [25, 25, 30, 30] };
/** Lower deviation ei of the shaft zones (ISO 286-2), µm, per range. */
const EI: Record<ShaftZone, number[]> = {
  k: [2, 2, 2, 2],
  n: [17, 17, 20, 20],
  p: [26, 26, 32, 32],
  r: [34, 34, 41, 43],
  s: [43, 43, 53, 59],
  u: [60, 70, 87, 102],
};

function rangeOf(d: number): number {
  assertPositive('d', d);
  const i = RANGES.findIndex(([lo, hi]) => d > lo && d <= hi);
  if (i < 0) throw new RangeError(`the fit table covers 30 < d ≤ 80 mm, not ${d}`);
  return i;
}

/**
 * Limits of a shaft zone, e.g. s6 on ø50: +43 … +59 µm (ISO 286-2).
 * @example shaftLimits('s', 6, 50) → { lower: 43, upper: 59 }
 */
export function shaftLimits(zone: ShaftZone, grade: 6 | 7, d: number): Limits {
  const i = rangeOf(d);
  const lower = EI[zone][i];
  return { lower, upper: lower + IT[grade][i] };
}

/**
 * Limits of the basic hole H (lower deviation 0), e.g. H7 on ø50: 0 … +25 µm.
 * @example holeLimits(7, 50) → { lower: 0, upper: 25 }
 */
export function holeLimits(grade: 6 | 7, d: number): Limits {
  return { lower: 0, upper: IT[grade][rangeOf(d)] };
}

/**
 * Smallest and largest interference of a hole and a shaft, µm (negative = clearance): the smallest shaft in the
 * largest hole, and the largest shaft in the smallest hole.
 * @example fitInterference({0, 25}, {43, 59}) → { min: 18, max: 59 }
 */
export function fitInterference(hole: Limits, shaft: Limits): { min: number; max: number } {
  return { min: shaft.lower - hole.upper, max: shaft.upper - hole.lower };
}

/**
 * Interference lost when the surface peaks are flattened on pressing, µm: 0.4·(Rz shaft + Rz bore) (DIN 7190-1).
 * @example smoothingLoss(4, 6.3) ≈ 4.12 µm
 */
export function smoothingLoss(rzShaft: number, rzBore: number, factor = 0.4): number {
  assertNonNegative('rzShaft', rzShaft);
  assertNonNegative('rzBore', rzBore);
  return factor * (rzShaft + rzBore);
}

/** Elastic constants of a material: Young’s modulus E (MPa), Poisson’s ratio ν, thermal expansion α (1/K). */
export interface Elastic {
  E: number;
  nu: number;
  alpha: number;
}

export const STEEL_ELASTIC: Elastic = { E: 210000, nu: 0.3, alpha: 11e-6 };
/** Grey cast iron EN-GJL-250: much softer than steel. */
export const CAST_IRON_ELASTIC: Elastic = { E: 110000, nu: 0.25, alpha: 10e-6 };

/** A hub of outside diameter D on a shaft with a bore di (0 for a solid shaft), fit diameter d, mm. */
export interface FitGeometry {
  d: number;
  D: number;
  di?: number;
}

/**
 * Compliance of the fit, mm/MPa: the interference (mm, diametral) one MPa of pressure needs,
 * K = d·[ (1/E_hub)·((1 + Q_a²)/(1 − Q_a²) + ν_hub) + (1/E_shaft)·((1 + Q_i²)/(1 − Q_i²) − ν_shaft) ],
 * Q_a = d / D, Q_i = d_i / d (Lamé, plane stress).
 */
export function fitCompliance(g: FitGeometry, hub: Elastic = STEEL_ELASTIC, shaft: Elastic = STEEL_ELASTIC): number {
  assertPositive('d', g.d);
  const di = g.di ?? 0;
  assertNonNegative('di', di);
  if (!(g.D > g.d)) throw new RangeError(`the hub must be thicker than the bore: D ${g.D} > d ${g.d}`);
  if (!(di < g.d)) throw new RangeError(`the shaft bore must be smaller than the shaft: di ${di} < d ${g.d}`);
  const qa = g.d / g.D;
  const qi = di / g.d;
  const hubPart = ((1 + qa * qa) / (1 - qa * qa) + hub.nu) / hub.E;
  const shaftPart = ((1 + qi * qi) / (1 - qi * qi) - shaft.nu) / shaft.E;
  return g.d * (hubPart + shaftPart);
}

/**
 * Contact pressure of an interference fit, MPa: p = δ / K, with δ the effective diametral interference in µm.
 * A clearance (δ ≤ 0) gives no pressure. Equal steels and a solid shaft give p = E·δ·(1 − Q²) / (2·d).
 * @example fitPressure(54.88, { d: 50, D: 85 }) ≈ 75.4 MPa
 */
export function fitPressure(deltaUm: number, g: FitGeometry, hub: Elastic = STEEL_ELASTIC, shaft: Elastic = STEEL_ELASTIC): number {
  assertFinite('delta', deltaUm);
  return deltaUm <= 0 ? 0 : deltaUm / 1000 / fitCompliance(g, hub, shaft);
}

/** The effective interference (µm) that gives the pressure p: δ = p·K. */
export function interferenceFor(p: number, g: FitGeometry, hub: Elastic = STEEL_ELASTIC, shaft: Elastic = STEEL_ELASTIC): number {
  assertNonNegative('p', p);
  return p * fitCompliance(g, hub, shaft) * 1000;
}

export interface HubStresses {
  /** Hoop stress at the bore and at the outside, radial stress at the bore (= −p), MPa. */
  hoopBore: number;
  hoopOutside: number;
  radialBore: number;
  /** Equivalent stress at the bore: von Mises √(σt² − σt·σr + σr²) and Tresca σt − σr = 2p / (1 − Q²), MPa. */
  vonMises: number;
  tresca: number;
}

/**
 * Stresses in the hub under the fit pressure p (Lamé). The bore is the worst place: the hoop stress is largest there
 * and the radial stress is −p.
 * @example hubStresses(75.4, 50, 85).hoopBore ≈ 155 MPa
 */
export function hubStresses(p: number, d: number, D: number): HubStresses {
  assertNonNegative('p', p);
  assertPositive('d', d);
  if (!(D > d)) throw new RangeError(`the hub must be thicker than the bore: D ${D} > d ${d}`);
  const q2 = (d / D) ** 2;
  const hoopBore = (p * (1 + q2)) / (1 - q2);
  const radialBore = -p;
  return {
    hoopBore,
    hoopOutside: (2 * p * q2) / (1 - q2),
    radialBore,
    vonMises: Math.sqrt(hoopBore * hoopBore - hoopBore * radialBore + radialBore * radialBore),
    tresca: hoopBore - radialBore,
  };
}

/**
 * Hoop and radial stress at the radius r in a hub (d/2 ≤ r ≤ D/2) under the pressure p, MPa:
 * σt,r = p·Q²/(1 − Q²)·(1 ± (D/2)²/r²).
 */
export function hubStressAt(p: number, d: number, D: number, r: number): { hoop: number; radial: number } {
  const a = d / 2;
  const b = D / 2;
  if (!(r >= a - 1e-9 && r <= b + 1e-9)) throw new RangeError(`r ${r} is outside the hub ${a} … ${b}`);
  const k = (p * a * a) / (b * b - a * a);
  return { hoop: k * (1 + (b * b) / (r * r)), radial: k * (1 - (b * b) / (r * r)) };
}

/**
 * Torque the fit holds before it slips, N·m: T = μ·p·π·d²·L / 2 (the friction force μ·p·π·d·L at the radius d/2).
 * @example slipTorque(19.1, 50, 60, 0.15) ≈ 675.0 N·m
 */
export function slipTorque(p: number, d: number, L: number, mu: number): number {
  assertNonNegative('p', p);
  assertPositive('d', d);
  assertPositive('L', L);
  assertNonNegative('mu', mu);
  return (mu * p * Math.PI * d * d * L) / 2 / 1000;
}

/**
 * Axial force the fit holds, or needs to be pressed on or off, N: F = μ·p·π·d·L. Pressing on, the friction is lower
 * (oiled, sliding) than the one that holds the finished fit.
 */
export function axialFitForce(p: number, d: number, L: number, mu: number): number {
  assertNonNegative('p', p);
  assertPositive('d', d);
  assertPositive('L', L);
  assertNonNegative('mu', mu);
  return mu * p * Math.PI * d * L;
}

/**
 * Smallest effective interference (µm) for the fit to hold the torque T (N·m) with the safety S against slip:
 * p = 2·S·T / (μ·π·d²·L), δ = p·K.
 */
export function interferenceForTorque(T: number, g: FitGeometry, L: number, mu: number, S = 1, hub: Elastic = STEEL_ELASTIC, shaft: Elastic = STEEL_ELASTIC): number {
  assertNonNegative('T', T);
  assertPositive('L', L);
  assertPositive('mu', mu);
  assertPositive('S', S);
  const p = (2 * S * T * 1000) / (mu * Math.PI * g.d * g.d * L);
  return interferenceFor(p, g, hub, shaft);
}

/**
 * Temperature to heat the hub to for a shrink fit, °C: the bore must grow by the largest interference and a joining
 * clearance (d / 1000 by default) so that it slides on freely: ϑ = ϑ₀ + (δmax + s) / (α·d).
 * @example shrinkTemperature(59, 50) ≈ 218 °C
 */
export function shrinkTemperature(deltaMaxUm: number, d: number, alpha = STEEL_ELASTIC.alpha, ambient = 20, clearanceUm = d): number {
  assertFinite('deltaMax', deltaMaxUm);
  assertPositive('d', d);
  assertPositive('alpha', alpha);
  assertNonNegative('clearance', clearanceUm);
  return ambient + (Math.max(0, deltaMaxUm) + clearanceUm) / 1000 / (alpha * d);
}

/** Growth of a bore d (µm) heated from the ambient to ϑ: Δd = α·d·(ϑ − ϑ₀). */
export function boreGrowth(d: number, temperature: number, alpha = STEEL_ELASTIC.alpha, ambient = 20): number {
  assertPositive('d', d);
  return alpha * d * (temperature - ambient) * 1000;
}
