/**
 * Cylindrical worm gear pairs (worm and worm wheel, shafts crossed at 90°), DIN 3975 notation: axial module m, number
 * of starts z₁, diameter factor q = d₁/m, wheel teeth z₂, normal pressure angle αₙ. Units: mm, N, N·m, MPa, m/s,
 * rad. Pure logic.
 *
 * The geometry and the forces are exact for the ideal pair. The friction of a case-hardened, ground steel worm on a
 * bronze wheel is an estimate typical of the class (after the published friction curves of Niemann and Winter); the
 * DIN 3996 method corrects it for the oil, the roughness and the size, which is left out here. The contact stress is
 * the mean Hertzian stress of DIN 3996 (method B) with the mean Hertzian parameter p*ₘ given by the caller.
 */
import { assertInRange, assertInteger, assertNonNegative, assertPositive, degToRad } from './units';

export interface WormPairInput {
  /** Axial module of the worm = transverse module of the wheel, mm. */
  m: number;
  /** Number of starts of the worm. */
  z1: number;
  /** Diameter factor q = d₁ / m. */
  q: number;
  /** Number of teeth of the wheel. */
  z2: number;
  /** Normal pressure angle, degrees (default 20). */
  alphaNDeg?: number;
  /** Profile shift factor of the wheel (default 0). */
  x2?: number;
}

export interface WormPairGeometry {
  m: number;
  z1: number;
  q: number;
  z2: number;
  /** Ratio i = z₂ / z₁. */
  i: number;
  /** Reference diameters of the worm and of the wheel, mm. */
  d1: number;
  d2: number;
  /** Centre distance, mm. */
  a: number;
  /** Lead angle γ = atan(z₁ / q), rad. */
  gamma: number;
  /** Axial pitch p_x = π·m and lead p_z = z₁·p_x, mm. */
  px: number;
  pz: number;
  /** Normal and axial pressure angles, rad. */
  alphaN: number;
  alphaX: number;
  /** Tip and root diameters of the worm (hₐ = m, h_f = 1.2·m), mm. */
  da1: number;
  df1: number;
  /** Throat (tip) and root diameters of the wheel at its mid-plane, and its outside diameter, mm. */
  da2: number;
  df2: number;
  dae2: number;
  /** Face width of the wheel b₂ ≈ 2·m·√(q + 1) and threaded length of the worm b₁ ≈ (11 + 0.06·z₂)·m (rules of thumb), mm. */
  b2: number;
  b1: number;
}

/**
 * Geometry of a cylindrical worm pair after DIN 3975 (ZA/ZI worm, addendum m, dedendum 1.2·m).
 * @example wormPair({ m: 5, z1: 2, q: 10, z2: 40 }) → d₁ = 50, d₂ = 200, a = 125, γ = 11.31°
 */
export function wormPair(p: WormPairInput): WormPairGeometry {
  assertPositive('m', p.m);
  assertInteger('z1', p.z1);
  assertInRange('z1', p.z1, 1, 6);
  assertInRange('q', p.q, 5, 20);
  assertInteger('z2', p.z2, 20);
  const alphaNDeg = p.alphaNDeg ?? 20;
  assertInRange('alphaNDeg', alphaNDeg, 10, 30);
  const x2 = p.x2 ?? 0;
  assertInRange('x2', x2, -1, 1);
  const { m, z1, q, z2 } = p;
  const d1 = q * m;
  const d2 = z2 * m;
  const gamma = Math.atan(z1 / q);
  const alphaN = degToRad(alphaNDeg);
  const px = Math.PI * m;
  const da2 = d2 + 2 * m * (1 + x2);
  return {
    m,
    z1,
    q,
    z2,
    i: z2 / z1,
    d1,
    d2,
    a: (d1 + d2) / 2 + x2 * m,
    gamma,
    px,
    pz: z1 * px,
    alphaN,
    alphaX: Math.atan(Math.tan(alphaN) / Math.cos(gamma)),
    da1: d1 + 2 * m,
    df1: d1 - 2.4 * m,
    da2,
    df2: d2 - 2 * m * (1.2 - x2),
    dae2: da2 + m,
    b2: 2 * m * Math.sqrt(q + 1),
    b1: (11 + 0.06 * z2) * m,
  };
}

/** Sliding speed between the worm thread and the wheel teeth v_s = π·d₁·n₁ / (60000·cos γ), m/s. */
export function wormSlidingSpeed(d1: number, n1: number, gamma: number): number {
  assertPositive('d1', d1);
  assertNonNegative('n1', n1);
  assertInRange('gamma', gamma, 0, Math.PI / 3);
  return (Math.PI * d1 * n1) / (60000 * Math.cos(gamma));
}

/**
 * Tooth friction of a case-hardened ground steel worm on a bronze (CuSn12) wheel with a mineral gear oil against the
 * sliding speed: from about 0.12 at rest to 0.02 at 10 m/s (straight lines between the points of a typical curve).
 * Estimated – a real pair can be 20 % either way.
 */
export const WORM_FRICTION: readonly [number, number][] = [
  [0, 0.12],
  [0.1, 0.085],
  [0.25, 0.07],
  [0.5, 0.058],
  [1, 0.048],
  [2, 0.038],
  [3, 0.032],
  [5, 0.026],
  [10, 0.02],
  [15, 0.018],
];

/** The tooth friction coefficient μ at a sliding speed v_s (m/s), from WORM_FRICTION. */
export function wormFriction(vs: number): number {
  assertNonNegative('vs', vs);
  const t = WORM_FRICTION;
  if (vs >= t[t.length - 1][0]) return t[t.length - 1][1];
  for (let k = 1; k < t.length; k++)
    if (vs <= t[k][0]) {
      const [x0, y0] = t[k - 1];
      const [x1, y1] = t[k];
      return y0 + ((y1 - y0) * (vs - x0)) / (x1 - x0);
    }
  return t[t.length - 1][1];
}

/**
 * Efficiency of the tooth mesh with the friction angle ρ′ = atan(μ / cos αₙ):
 * worm driving η = tan γ / tan(γ + ρ′); wheel driving η′ = tan(γ − ρ′) / tan γ, which is ≤ 0 when γ ≤ ρ′ – the pair
 * is then self-locking: no torque on the wheel can turn the worm.
 * @example wormEfficiency(atan(0.2), 0.03) → η ≈ 0.85
 */
export function wormEfficiency(gamma: number, mu: number, alphaNDeg = 20): { rho: number; eta: number; etaBack: number; selfLocking: boolean } {
  assertInRange('gamma', gamma, 1e-6, Math.PI / 3);
  assertInRange('mu', mu, 0, 0.5);
  const rho = Math.atan(mu / Math.cos(degToRad(alphaNDeg)));
  const eta = Math.tan(gamma) / Math.tan(gamma + rho);
  const etaBack = Math.tan(gamma - rho) / Math.tan(gamma);
  return { rho, eta, etaBack, selfLocking: gamma <= rho };
}

/**
 * Forces on the teeth with the worm driving: torque T₁ (N·m) on the worm of reference diameter d₁ (mm).
 * F_t1 = 2000·T₁/d₁ = F_a2;  F_t2 = F_a1 = F_t1 / tan(γ + ρ′);  F_r = F_t1·tan αₙ·cos ρ′ / sin(γ + ρ′). N.
 */
export function wormForces(T1: number, d1: number, gamma: number, mu: number, alphaNDeg = 20): { Ft1: number; Fa1: number; Ft2: number; Fa2: number; Fr: number } {
  assertNonNegative('T1', T1);
  assertPositive('d1', d1);
  const { rho } = wormEfficiency(gamma, mu, alphaNDeg);
  const Ft1 = (2000 * T1) / d1;
  const Ft2 = Ft1 / Math.tan(gamma + rho);
  const Fr = (Ft1 * Math.tan(degToRad(alphaNDeg)) * Math.cos(rho)) / Math.sin(gamma + rho);
  return { Ft1, Fa1: Ft2, Ft2, Fa2: Ft1, Fr };
}

/** Reduced modulus of two bodies in contact E_red = 2 / ((1 − ν₁²)/E₁ + (1 − ν₂²)/E₂), MPa. */
export function reducedModulus(E1: number, nu1: number, E2: number, nu2: number): number {
  assertPositive('E1', E1);
  assertPositive('E2', E2);
  assertInRange('nu1', nu1, 0, 0.5);
  assertInRange('nu2', nu2, 0, 0.5);
  return 2 / ((1 - nu1 * nu1) / E1 + (1 - nu2 * nu2) / E2);
}

/**
 * Mean Hertzian contact stress of the pair (DIN 3996, method B): σ_Hm = (4/π)·√(p*ₘ·T₂·1000·E_red / a³), MPa, with
 * T₂ in N·m and a in mm. p*ₘ is the mean Hertzian parameter of the geometry (about 0.9 … 1.1 for q ≈ 10 and z₁ = 1 … 3).
 */
export function wormContactStress(T2: number, a: number, Ered: number, pm = 1): number {
  assertNonNegative('T2', T2);
  assertPositive('a', a);
  assertPositive('Ered', Ered);
  assertInRange('pm', pm, 0.3, 2);
  return (4 / Math.PI) * Math.sqrt((pm * T2 * 1000 * Ered) / a ** 3);
}

/**
 * Bending deflection of a worm shaft under the mesh force F (N) at the middle of its bearing span L (mm), the shaft
 * taken as a bar of the worm's root diameter d_f1 (mm): δ = F·L³ / (48·E·I), I = π·d_f1⁴/64. mm.
 */
export function wormDeflection(F: number, L: number, df1: number, E = 210000): number {
  assertNonNegative('F', F);
  assertPositive('L', L);
  assertPositive('df1', df1);
  assertPositive('E', E);
  return (F * L ** 3) / (48 * E * ((Math.PI * df1 ** 4) / 64));
}

/**
 * Steady oil temperature of a gearbox that loses lossW watts through a housing of areaM2 square metres with a heat
 * transfer coefficient k (W/m²K): ϑ = ϑ_air + P_loss / (k·A), °C.
 */
export function gearboxOilTemperature(lossW: number, areaM2: number, k: number, airC = 20): number {
  assertNonNegative('lossW', lossW);
  assertPositive('areaM2', areaM2);
  assertPositive('k', k);
  return airC + lossW / (k * areaM2);
}
