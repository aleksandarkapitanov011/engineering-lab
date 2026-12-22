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

/**
 * ISO 281 factors of a deep groove ball bearing (normal clearance) for the ratio Fa/C0, interpolated linearly:
 * Fa/C0 → e, Y. With Fa/Fr ≤ e the axial load does not count (X = 1, Y = 0); above it X = 0.56.
 */
const DEEP_GROOVE_XY: readonly (readonly [number, number, number])[] = [
  [0.014, 0.19, 2.3],
  [0.028, 0.22, 1.99],
  [0.056, 0.26, 1.71],
  [0.084, 0.28, 1.55],
  [0.11, 0.3, 1.45],
  [0.17, 0.34, 1.31],
  [0.28, 0.38, 1.15],
  [0.42, 0.42, 1.04],
  [0.56, 0.44, 1.0],
];

/**
 * Equivalent dynamic load of a deep groove ball bearing under a radial Fr and an axial Fa (N): the limit e and the
 * factor Y from the ISO 281 table for Fa/C0, then P = X·Fr + Y·Fa.
 * @example deepGrooveLoad(2000, 860, 19000) → e ≈ 0.245, X = 0.56, Y ≈ 1.80, P ≈ 2670 N
 */
export function deepGrooveLoad(Fr: number, Fa: number, C0: number): { e: number; X: number; Y: number; P: number } {
  assertNonNegative('Fr', Fr);
  assertNonNegative('Fa', Fa);
  assertPositive('C0', C0);
  const t = DEEP_GROOVE_XY;
  const q = Math.min(Math.max(Fa / C0, t[0][0]), t[t.length - 1][0]);
  let e = t[0][1];
  let Yt = t[0][2];
  for (let i = 1; i < t.length; i++) {
    if (q <= t[i][0]) {
      const u = (q - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
      e = t[i - 1][1] + u * (t[i][1] - t[i - 1][1]);
      Yt = t[i - 1][2] + u * (t[i][2] - t[i - 1][2]);
      break;
    }
  }
  if (Fa === 0 || Fa <= e * Fr) return { e, X: 1, Y: 0, P: Fr };
  return { e, X: 0.56, Y: Yt, P: 0.56 * Fr + Yt * Fa };
}

/**
 * The basic dynamic load rating a bearing needs for a life of L10h hours at n min⁻¹ under P:
 * C = P · (60·n·L10h / 10⁶)^(1/p).
 * @example requiredDynamicRating(1000, 16667, 'ball', 1000) ≈ 10 000 N
 */
export function requiredDynamicRating(P: number, L10h: number, kind: BearingSpec['kind'], rpm: number): number {
  assertPositive('P', P);
  assertPositive('L10h', L10h);
  assertPositive('rpm', rpm);
  return P * ((60 * rpm * L10h) / 1e6) ** (1 / lifeExponent(kind));
}

/**
 * Speed of the cage (and of the rolling elements round the bearing) as a share of the inner ring's speed, outer
 * ring standing: f = ½·(1 − Dw/Dpw · cos α). A little under one half.
 * @param Dw rolling element diameter, mm @param Dpw pitch diameter, mm @param contactDeg contact angle
 * @example cageSpeedRatio(12.7, 60) ≈ 0.394
 */
export function cageSpeedRatio(Dw: number, Dpw: number, contactDeg = 0): number {
  assertPositive('Dw', Dw);
  assertPositive('Dpw', Dpw);
  if (Dw >= Dpw) throw new RangeError(`Dw ${Dw} must be smaller than Dpw ${Dpw}`);
  return 0.5 * (1 - (Dw / Dpw) * Math.cos((contactDeg * Math.PI) / 180));
}

/**
 * Ball pass frequency over the outer ring (Hz): how often a rolling element runs over a fixed spot of the outer
 * raceway, BPFO = Z · n/60 · f. A damaged spot there shows in the vibration at this frequency.
 * @example outerRacePassFrequency(9, 12.7, 60, 960) ≈ 56.7 Hz
 */
export function outerRacePassFrequency(Z: number, Dw: number, Dpw: number, rpm: number, contactDeg = 0): number {
  assertPositive('Z', Z);
  assertPositive('rpm', rpm);
  return (Z * rpm * cageSpeedRatio(Dw, Dpw, contactDeg)) / 60;
}

/**
 * Radial load on each rolling element of a bearing without internal clearance (Stribeck, Palmgren): the elements
 * within ±90° of the load line carry Q(ψ) = Qmax·cos^e ψ, e = 1.5 for balls (point contact) and 1.11 for rollers
 * (line contact); Qmax follows from the balance Fr = Σ Q(ψ)·cos ψ for the positions given. `psi` are the angles of
 * the elements from the load line, rad. Returns the load of every element, N.
 */
export function rollingElementLoads(Fr: number, psi: number[], kind: BearingSpec['kind']): number[] {
  assertNonNegative('Fr', Fr);
  const e = kind === 'ball' ? 1.5 : 1.11;
  const c = psi.map((p) => Math.cos(p));
  const sum = c.reduce((s, x) => s + (x > 0 ? x ** (e + 1) : 0), 0);
  if (Fr === 0 || sum === 0) return c.map(() => 0);
  const Qmax = Fr / sum;
  return c.map((x) => (x > 0 ? Qmax * x ** e : 0));
}

/** Stribeck's estimate of the most loaded rolling element with a normal internal clearance: 5·Fr/Z for balls, 4.6·Fr/Z for rollers. */
export function stribeckMaxLoad(Fr: number, Z: number, kind: BearingSpec['kind']): number {
  assertNonNegative('Fr', Fr);
  assertPositive('Z', Z);
  return ((kind === 'ball' ? 5 : 4.6) * Fr) / Z;
}

/**
 * Hertz line contact of two parallel cylinders (a roller on a raceway), both steel unless E and ν are given. `R1`
 * and `R2` are the radii (mm), a negative one for a concave surface (the outer raceway); `l` is the length that
 * carries (mm). Returns the largest pressure p0 = √(Q·E′ / (2π·l·R)) with 1/R = 1/R1 + 1/R2 and the half-width b of
 * the contact band (mm), where E′ = E / (1 − ν²).
 */
export function hertzLineContact(Q: number, l: number, R1: number, R2: number, E = 210000, nu = 0.3): { p0: number; b: number } {
  assertNonNegative('Q', Q);
  assertPositive('l', l);
  const R = 1 / (1 / R1 + 1 / R2);
  if (!(R > 0 && Number.isFinite(R))) throw new RangeError(`the contact must close: R = ${R}`);
  const Ep = E / (1 - nu * nu);
  const b = Math.sqrt((8 * Q * R) / (Math.PI * l * Ep));
  return { p0: (2 * Q) / (Math.PI * b * l), b };
}

/**
 * Hertz point contact of a ball on a raceway, both steel unless given otherwise, with the approximation of Hamrock
 * and Brewe for the ellipse (within a few per cent of the exact elliptic integrals). `Rx` is the reduced radius in
 * the rolling direction and `Ry` across it, 1/R = 1/r_ball + 1/r_race with a negative radius for a concave groove.
 * Returns the largest pressure p0 = 3Q / (2π·a·b) and the half-axes a (across) and b (along the rolling), mm.
 */
export function hertzPointContact(Q: number, Rx: number, Ry: number, E = 210000, nu = 0.3): { p0: number; a: number; b: number } {
  assertNonNegative('Q', Q);
  assertPositive('Rx', Rx);
  assertPositive('Ry', Ry);
  const Ep = E / (1 - nu * nu);
  const ratio = Ry / Rx;
  const k = 1.0339 * ratio ** 0.636;
  const Ell = 1.0003 + 0.5968 / ratio;
  const R = 1 / (1 / Rx + 1 / Ry);
  const a = ((6 * k * k * Ell * Q * R) / (Math.PI * Ep)) ** (1 / 3);
  const b = ((6 * Ell * Q * R) / (Math.PI * k * Ep)) ** (1 / 3);
  return { p0: Q > 0 ? (3 * Q) / (2 * Math.PI * a * b) : 0, a, b };
}

/**
 * Life modification factor for reliability (ISO 281:2007, from the Weibull spread of bearing lives):
 * a1 = 0.95·(ln(100/R) / ln(100/90))^(2/3) + 0.05 for a reliability R of 90…99.95 %; 1 at R = 90 % (the L10 life),
 * 0.64 at 95 %, 0.25 at 99 %. The life that R per cent of the bearings outlive is Ln = a1·L10.
 */
export function reliabilityFactor(R: number): number {
  if (!(R >= 90 && R <= 99.95)) throw new RangeError(`reliability ${R} % is outside 90…99.95 %`);
  return 0.95 * (Math.log(100 / R) / Math.log(100 / 90)) ** (2 / 3) + 0.05;
}

/** Equivalent static load of a deep groove ball bearing (ISO 76): P0 = 0.6·Fr + 0.5·Fa, but never less than Fr. */
export function deepGrooveStaticLoad(Fr: number, Fa: number): number {
  assertNonNegative('Fr', Fr);
  assertNonNegative('Fa', Fa);
  return Math.max(Fr, 0.6 * Fr + 0.5 * Fa);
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
