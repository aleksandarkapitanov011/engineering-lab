/**
 * Power screws (lead screws with a nut, as in a screw jack or a press): the ISO 2904 trapezoidal thread, the torque
 * to raise and to lower a load, the friction of the collar the load sits on, the efficiency and self-locking, the
 * pressure on the nut threads, and the buckling of the screw as a column (Euler and Tetmajer). Units: mm, N, N·m,
 * MPa, degrees. Pure logic.
 *
 * The thread friction treats the flanks as a wedge: the friction angle on a flank of half-angle β is
 * ρ′ = atan(μ / cos β), β = 15° for the trapezoidal thread. The collar torque uses the friction radius of a ring
 * under uniform pressure (a new, not yet worn-in face). The Tetmajer lines are the published values for the
 * structural steels (they are a fit to tests, valid between λ₀ and the proportional limit λ_p).
 */
import { assertInRange, assertInteger, assertNonNegative, assertPositive, degToRad } from './units';

export interface TrapezoidalThread {
  /** Nominal (major) diameter of the screw and pitch, mm. */
  d: number;
  P: number;
  /** Clearance at the crest aᶜ, mm. */
  ac: number;
  /** Pitch diameter d₂ = D₂ = d − P/2, mm. */
  d2: number;
  /** Minor diameter of the screw d₃ = d − 2·h₃ and of the nut D₁ = d − P, mm. */
  d3: number;
  D1: number;
  /** Major diameter of the nut D₄ = d + 2·aᶜ, mm. */
  D4: number;
  /** Thread depth of the screw h₃ = P/2 + aᶜ and the flank overlap H₁ = P/2, mm. */
  h3: number;
  H1: number;
  /** Core section of the screw π·d₃²/4, mm². */
  A3: number;
}

/**
 * ISO 2904 basic profile of a trapezoidal thread Tr d × P (30° included angle).
 * @example trapezoidalThread(32, 6) → d₂ = 29, d₃ = 25, D₁ = 26, D₄ = 33
 */
export function trapezoidalThread(d: number, P: number): TrapezoidalThread {
  assertPositive('d', d);
  assertInRange('P', P, 1.5, 44);
  const ac = P <= 1.5 ? 0.15 : P <= 5 ? 0.25 : P <= 12 ? 0.5 : 1;
  const h3 = P / 2 + ac;
  const d3 = d - 2 * h3;
  if (d3 <= 0) throw new RangeError(`pitch ${P} too large for d ${d}`);
  return { d, P, ac, d2: d - P / 2, d3, D1: d - P, D4: d + 2 * ac, h3, H1: P / 2, A3: (Math.PI * d3 * d3) / 4 };
}

/** Lead angle of a thread with `starts` starts on its pitch diameter: φ = atan(n·P / (π·d₂)), degrees. */
export function screwLeadAngle(P: number, d2: number, starts = 1): number {
  assertPositive('P', P);
  assertPositive('d2', d2);
  assertInteger('starts', starts);
  return (Math.atan((starts * P) / (Math.PI * d2)) * 180) / Math.PI;
}

/**
 * Friction angle of a thread whose flanks lean by `halfAngleDeg` (15° trapezoidal, 30° metric, 0° square):
 * ρ′ = atan(μ / cos β), degrees.
 * @example screwFrictionAngle(0.1) ≈ 5.91°
 */
export function screwFrictionAngle(mu: number, halfAngleDeg = 15): number {
  assertInRange('mu', mu, 0.01, 1);
  assertInRange('halfAngleDeg', halfAngleDeg, 0, 45);
  return (Math.atan(mu / Math.cos(degToRad(halfAngleDeg))) * 180) / Math.PI;
}

/**
 * Torque in the thread to raise a load F: T = F·d₂/2·tan(φ + ρ′); to lower it: F·d₂/2·tan(ρ′ − φ). A negative
 * lowering torque means the load turns the screw down by itself – the thread does not lock. N·m.
 * @example screwThreadTorque(30000, 29, 3.768, 5.911) ≈ { raise: 74.2, lower: 16.3 }
 */
export function screwThreadTorque(F: number, d2: number, leadDeg: number, frictionDeg: number): { raise: number; lower: number } {
  assertNonNegative('F', F);
  assertPositive('d2', d2);
  assertInRange('leadDeg', leadDeg, 0, 45);
  assertInRange('frictionDeg', frictionDeg, 0, 45);
  const k = (F * d2) / 2000;
  return { raise: k * Math.tan(degToRad(leadDeg + frictionDeg)), lower: k * Math.tan(degToRad(frictionDeg - leadDeg)) };
}

/**
 * Friction radius of a flat ring under uniform pressure: r = (D³ − d³) / (3·(D² − d²)), mm. A full disc (d = 0)
 * gives D/3.
 */
export function collarFrictionRadius(Dout: number, Din: number): number {
  assertPositive('Dout', Dout);
  assertInRange('Din', Din, 0, Dout - 1e-9);
  return (Dout ** 3 - Din ** 3) / (3 * (Dout ** 2 - Din ** 2));
}

/**
 * Torque the collar takes when the load turns on it: T = μ·F·r_μ, N·m (r_μ from collarFrictionRadius).
 * @example collarTorque(30000, 0.12, 36, 16) ≈ 49.1 N·m
 */
export function collarTorque(F: number, mu: number, Dout: number, Din: number): number {
  assertNonNegative('F', F);
  assertInRange('mu', mu, 0.001, 1);
  return (mu * F * collarFrictionRadius(Dout, Din)) / 1000;
}

/**
 * Efficiency of the thread when it raises the load: η = tan φ / tan(φ + ρ′); and when the load drives the screw
 * back: η′ = tan(φ − ρ′) / tan φ (≤ 0: self-locking).
 * @example screwEfficiency(3.768, 5.911) ≈ { eta: 0.386, etaBack: −0.57 }
 */
export function screwEfficiency(leadDeg: number, frictionDeg: number): { eta: number; etaBack: number; selfLocking: boolean } {
  assertInRange('leadDeg', leadDeg, 0.01, 45);
  assertInRange('frictionDeg', frictionDeg, 0, 45);
  const phi = degToRad(leadDeg);
  const rho = degToRad(frictionDeg);
  return { eta: Math.tan(phi) / Math.tan(phi + rho), etaBack: Math.tan(phi - rho) / Math.tan(phi), selfLocking: leadDeg <= frictionDeg };
}

/**
 * Mean pressure on the engaged flanks of a nut with z threads: p = F / (z·π·d₂·H₁), MPa.
 * @example nutFlankPressure(30000, 29, 3, 11) ≈ 9.98 MPa
 */
export function nutFlankPressure(F: number, d2: number, H1: number, z: number): number {
  assertNonNegative('F', F);
  assertPositive('d2', d2);
  assertPositive('H1', H1);
  assertPositive('z', z);
  return F / (z * Math.PI * d2 * H1);
}

/**
 * Threads a nut needs so that the flank pressure stays at p_allowed: z = F / (π·d₂·H₁·p), rounded up.
 * @example nutThreadsNeeded(30000, 29, 3, 10) → 11
 */
export function nutThreadsNeeded(F: number, d2: number, H1: number, pAllowed: number): number {
  assertPositive('pAllowed', pAllowed);
  return Math.ceil(nutFlankPressure(F, d2, H1, 1) / pAllowed - 1e-9);
}

/** A Tetmajer line σ_k = a − b·λ (MPa), valid from λ₀ to the proportional limit λ_p. */
export interface TetmajerLine {
  a: number;
  b: number;
  lambda0: number;
  lambdaP: number;
}

/** Published Tetmajer lines of the structural steels (S235 ≈ St 37, E335 ≈ St 60, also used for C45). */
export const TETMAJER: Record<'S235' | 'E335', TetmajerLine> = {
  S235: { a: 310, b: 1.14, lambda0: 60, lambdaP: 104 },
  E335: { a: 335, b: 0.62, lambda0: 60, lambdaP: 89 },
};

/**
 * Buckling of a round bar of diameter d as a column of length L with the effective length factor K (2 one end
 * fixed and one free, 1 both pinned, 0.7 fixed–pinned, 0.5 both fixed): slenderness λ = K·L / i, i = d/4.
 * Above λ_p Euler σ_k = π²·E / λ²; between λ₀ and λ_p the Tetmajer line; below λ₀ the bar does not buckle and
 * σ_k is the line at λ₀ (the yield governs). MPa.
 * @example columnBuckling(300, 25, 2, 210000, TETMAJER.E335) → λ = 96, Euler σ_k ≈ 225 MPa
 */
export function columnBuckling(L: number, d: number, K: number, E: number, line: TetmajerLine): { lambda: number; sigmaK: number; mode: 'euler' | 'tetmajer' | 'short' } {
  assertPositive('L', L);
  assertPositive('d', d);
  assertInRange('K', K, 0.3, 3);
  assertPositive('E', E);
  const lambda = (K * L) / (d / 4);
  if (lambda >= line.lambdaP) return { lambda, sigmaK: (Math.PI ** 2 * E) / lambda ** 2, mode: 'euler' };
  if (lambda >= line.lambda0) return { lambda, sigmaK: line.a - line.b * lambda, mode: 'tetmajer' };
  return { lambda, sigmaK: line.a - line.b * line.lambda0, mode: 'short' };
}
