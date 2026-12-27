/**
 * Belt and chain drives: ratios, speeds and sprocket geometry; roller chains – links and centre distance, the rated
 * power (ACA equations), the polygon effect, the forces and the wear limit; and the design of a V-belt drive by the usual
 * catalogue method (DIN 7753-2 / ISO 5292 style): datum length and centre distance, the arc of contact on the small
 * pulley and its correction factor, the number of belts, the tight- and slack-side forces, the static tension to
 * fit and the load on the shafts, and the Euler–Eytelwein limit of a belt wrapped round a pulley.
 * Units: mm, rpm, m/s, kW, N, rad. Pure logic.
 */
import { assertInRange, assertInteger, assertNonNegative, assertPositive } from './units';

/** Belt drive ratio i = D₂ / D₁ (pitch diameters, mm; slip neglected). */
export function beltRatio(dDriver: number, dDriven: number): number {
  assertPositive('dDriver', dDriver);
  assertPositive('dDriven', dDriven);
  return dDriven / dDriver;
}

/** Belt speed v = π·D·n / 60 000, m/s. */
export function beltSpeed(dPulley: number, rpm: number): number {
  assertPositive('dPulley', dPulley);
  assertNonNegative('rpm', rpm);
  return (Math.PI * dPulley * rpm) / 60000;
}

/**
 * Pitch diameter of a chain sprocket: d = p / sin(180° / z), mm.
 * @example sprocketPitchDiameter(15.875, 15) ≈ 76.35 mm
 */
export function sprocketPitchDiameter(pitch: number, z: number): number {
  assertPositive('pitch', pitch);
  assertInteger('z', z, 3);
  return pitch / Math.sin(Math.PI / z);
}

/** Mean chain speed v = z·p·n / 60 000, m/s. */
export function chainSpeed(pitch: number, z: number, rpm: number): number {
  assertPositive('pitch', pitch);
  assertInteger('z', z, 3);
  assertNonNegative('rpm', rpm);
  return (z * pitch * rpm) / 60000;
}

/** Chain drive ratio i = z₂ / z₁. */
export function chainRatio(zDriver: number, zDriven: number): number {
  assertInteger('zDriver', zDriver, 3);
  assertInteger('zDriven', zDriven, 3);
  return zDriven / zDriver;
}

/**
 * Number of chain links for two sprockets at centre distance a (classic approximation):
 * X = 2a/p + (z₁ + z₂)/2 + ((z₂ − z₁)/2π)² · p/a, rounded up to an even number.
 */
export function chainLinks(pitch: number, z1: number, z2: number, a: number): number {
  assertPositive('pitch', pitch);
  assertInteger('z1', z1, 3);
  assertInteger('z2', z2, 3);
  assertPositive('a', a);
  const x = (2 * a) / pitch + (z1 + z2) / 2 + ((z2 - z1) / (2 * Math.PI)) ** 2 * (pitch / a);
  const n = Math.ceil(x - 1e-9);
  return n % 2 === 0 ? n : n + 1;
}

/**
 * Centre distance of a chain of X links round sprockets of z₁ and z₂ teeth (the classic formula of chainLinks
 * solved for a): a = p/4 · [X − (z₁ + z₂)/2 + √((X − (z₁ + z₂)/2)² − 8·((z₂ − z₁)/2π)²)], mm.
 * @example chainCentreDistance(25.4, 19, 38, 88) ≈ 751.7 mm
 */
export function chainCentreDistance(pitch: number, z1: number, z2: number, links: number): number {
  assertPositive('pitch', pitch);
  assertInteger('z1', z1, 3);
  assertInteger('z2', z2, 3);
  assertInteger('links', links, 4);
  const m = links - (z1 + z2) / 2;
  const q = 8 * ((z2 - z1) / (2 * Math.PI)) ** 2;
  if (!(m > 0 && m * m >= q)) throw new RangeError(`${links} links are too few for sprockets of ${z1} and ${z2} teeth`);
  return (pitch / 4) * (m + Math.sqrt(m * m - q));
}

/** Rated power of a simplex roller chain on its small sprocket, kW. */
export interface ChainRating {
  /** Limited by the fatigue of the link plates (it governs at low and middle speeds). */
  linkPlate: number;
  /** Limited by the impact of the rollers and bushes on the teeth (it governs at high speeds). */
  rollerBush: number;
  /** The smaller of the two. */
  rated: number;
}

/**
 * Rated power of a simplex roller chain of the A series (ISO 606 A = ANSI) by the American Chain Association
 * equations (Shigley, Mechanical Engineering Design, eqs. 17-32 and 17-33), for 15 000 h at full load with the
 * lubrication its speed needs: link plates H₁ = 0.004·z₁^1.08·n₁^0.9·p^(3 − 0.07p) hp, rollers and bushes
 * H₂ = 1000·K_r·z₁^1.5·p^0.8 / n₁^1.5 hp (p in inches, K_r = 17 for chains from No. 40 up). Converted to kW.
 * @example chainRating(25.4, 19, 207.14).rated ≈ 8.72 kW (link plates)
 */
export function chainRating(pitchMm: number, z1: number, n1: number): ChainRating {
  assertPositive('pitch', pitchMm);
  assertInteger('z1', z1, 7);
  assertPositive('n1', n1);
  const p = pitchMm / 25.4;
  const hp = 0.7457;
  const linkPlate = 0.004 * z1 ** 1.08 * n1 ** 0.9 * p ** (3 - 0.07 * p) * hp;
  const rollerBush = ((1000 * 17 * z1 ** 1.5 * p ** 0.8) / n1 ** 1.5) * hp;
  return { linkPlate, rollerBush, rated: Math.min(linkPlate, rollerBush) };
}

/**
 * Polygon effect: the chain leaves a sprocket as from a polygon of z sides, its speed goes between v·cos(180°/z)
 * and v once a tooth. Returns the variation 1 − cos(π/z) (19 teeth: 1.4 %, 11 teeth: 4.1 %).
 * @example polygonVariation(19) ≈ 0.0136
 */
export function polygonVariation(z: number): number {
  assertInteger('z', z, 3);
  return 1 - Math.cos(Math.PI / z);
}

/**
 * Chordal rise: how far the chain line rises and falls once a tooth as the sprocket turns,
 * r·(1 − cos(180°/z)) with r = d/2 the pitch radius, mm.
 * @example chordalRise(25.4, 19) ≈ 1.05 mm
 */
export function chordalRise(pitch: number, z: number): number {
  return (sprocketPitchDiameter(pitch, z) / 2) * polygonVariation(z);
}

/** The forces of a chain drive, N. */
export interface ChainForces {
  /** Pull of the tight side from the power: F = 1000·P / v. */
  F: number;
  /** Centrifugal pull in both sides: F_c = q·v². */
  Fc: number;
  /** The tight side: F + F_c (the slack side carries only F_c and its own weight). */
  F1: number;
  /** Load on the shafts: about k·F (k ≈ 1.15 for a horizontal drive, 1.05 for a vertical one). */
  shaft: number;
}

/**
 * Forces of a roller chain carrying P (kW) at the mean speed v (m/s), mass q per metre (kg/m). The slack side
 * needs no pretension – the teeth do not rely on friction – so the shafts carry little more than the pull itself.
 * @example chainForces(7.2, 1.666, 2.6).F ≈ 4322 N
 */
export function chainForces(P: number, v: number, massPerM: number, kShaft = 1.15): ChainForces {
  assertPositive('P', P);
  assertPositive('v', v);
  assertNonNegative('massPerM', massPerM);
  assertInRange('kShaft', kShaft, 1, 1.5);
  const F = (1000 * P) / v;
  const Fc = massPerM * v * v;
  return { F, Fc, F1: F + Fc, shaft: kShaft * F };
}

/**
 * Largest wear elongation of a roller chain before it is replaced: 3 % of its length, less on a large sprocket
 * (200/z₂ %, from 67 teeth up) – the worn chain rides higher on the teeth and jumps them sooner. As a fraction.
 * @example chainWearLimit(38) = 0.03
 */
export function chainWearLimit(z2: number): number {
  assertInteger('z2', z2, 3);
  return Math.min(0.03, 2 / z2);
}

/**
 * Datum length of an open belt round two pulleys: L = 2a + π(d₁ + d₂)/2 + (d₂ − d₁)²/(4a), mm.
 * @example beltDatumLength(140, 200, 450) ≈ 1436.1 mm
 */
export function beltDatumLength(d1: number, d2: number, a: number): number {
  assertPositive('d1', d1);
  assertPositive('d2', d2);
  assertPositive('a', a);
  return 2 * a + (Math.PI * (d1 + d2)) / 2 + (d2 - d1) ** 2 / (4 * a);
}

/**
 * Centre distance for a belt of datum length L: a = p + √(p² − q), p = L/4 − π(d₁ + d₂)/8, q = (d₂ − d₁)²/8, mm.
 * The inverse of beltDatumLength.
 * @example beltCentreDistance(1400, 140, 200) ≈ 432.0 mm
 */
export function beltCentreDistance(L: number, d1: number, d2: number): number {
  assertPositive('L', L);
  assertPositive('d1', d1);
  assertPositive('d2', d2);
  const p = L / 4 - (Math.PI * (d1 + d2)) / 8;
  const q = (d2 - d1) ** 2 / 8;
  if (!(p > 0 && p * p >= q)) throw new RangeError(`a belt of ${L} mm is too short for pulleys ø${d1} and ø${d2}`);
  return p + Math.sqrt(p * p - q);
}

/**
 * Arc of contact on the small pulley: β = π − 2·asin((d₂ − d₁)/(2a)), rad (the large pulley has 2π − β).
 * @example radToDeg(wrapAngle(140, 200, 432)) ≈ 172.0°
 */
export function wrapAngle(dSmall: number, dLarge: number, a: number): number {
  assertPositive('dSmall', dSmall);
  assertPositive('a', a);
  if (!(dLarge >= dSmall)) throw new RangeError('the first pulley must be the small one');
  const s = (dLarge - dSmall) / (2 * a);
  if (!(s < 1)) throw new RangeError('the pulleys overlap: the centre distance is too small');
  return Math.PI - 2 * Math.asin(s);
}

/**
 * Arc-of-contact correction factor c₁ (K) of the rated power of a V-belt, from (d₂ − d₁)/a: 1.00 at 0 (180°), 0.99
 * at 0.1, 0.97 at 0.2, 0.96 at 0.3, 0.94 at 0.4, 0.93 at 0.5, 0.91 at 0.6, 0.89 at 0.7 … 0.65 at 1.5 (83°), straight
 * lines between (the common catalogue table, e.g. the Mitsuboshi DIN design manual, table 2-6).
 * @example arcCorrectionFactor(140, 200, 432) ≈ 0.982
 */
export function arcCorrectionFactor(dSmall: number, dLarge: number, a: number): number {
  const x = (dLarge - dSmall) / a;
  assertInRange('(d2 - d1)/a', x, 0, 1.5);
  const k = [1, 0.99, 0.97, 0.96, 0.94, 0.93, 0.91, 0.89, 0.87, 0.85, 0.82, 0.8, 0.77, 0.73, 0.7, 0.65];
  const i = Math.min(14, Math.floor(x * 10));
  const f = x * 10 - i;
  return k[i] + (k[i + 1] - k[i]) * f;
}

/**
 * Number of belts: z = P_d / (P_belt · c₁ · c₃), rounded up. P_d is the design power (power × service factor),
 * P_belt the rated power of one belt on the small pulley at its speed (basic + ratio addition), c₁ the arc-of-contact
 * and c₃ the length factor.
 * @example beltsNeeded(9, 6.0, 0.982, 0.91) = 2 (1.68 rounded up)
 */
export function beltsNeeded(Pd: number, Pbelt: number, c1: number, c3: number): number {
  assertPositive('Pd', Pd);
  assertPositive('Pbelt', Pbelt);
  assertPositive('c1', c1);
  assertPositive('c3', c3);
  return Math.ceil(Pd / (Pbelt * c1 * c3) - 1e-9);
}

/** The forces in one belt of a V-belt drive at its design power, N. */
export interface BeltForces {
  /** Effective pull of one belt: the difference of the two sides, F_u = 1000·P_d / (z·v). */
  Fu: number;
  /** Centrifugal force in each side: F_c = m′·v². */
  Fc: number;
  /** Tight side F₁ = F_u·1.25/c₁ + F_c and slack side F₂ = F_u·(1.25 − c₁)/c₁ + F_c. */
  F1: number;
  F2: number;
  /** The least static tension to fit per belt: T₀ = 0.9·((F₁ + F₂)/2). */
  T0: number;
  /** Load on the shafts from all belts with T₀ (the least) and with the 1.5·T₀ of a new drive (the most). */
  shaftMin: number;
  shaftMax: number;
}

/**
 * Forces of a V-belt drive by the common catalogue method: at the design power P_d (kW) the z belts running at v
 * (m/s) carry F₁/F₂ = 2.5/(2.5 − 2c₁) – 5 at an arc of 180°, less on a smaller arc; the belts are fitted with at
 * least T₀ = 0.9·{500·(2.5 − c₁)·P_d/(c₁·z·v) + m′v²} and at most 1.5·T₀ when new. The shafts carry
 * 2·z·T₀·sin(β/2) (β the arc on the small pulley). m′ is the mass of one belt per metre, kg/m.
 * @example beltForces(9, 2, 10.63, 0.982, 0.13, 3.0026).T0 ≈ 307.6 N
 */
export function beltForces(Pd: number, z: number, v: number, c1: number, massPerM: number, beta: number): BeltForces {
  assertPositive('Pd', Pd);
  assertInteger('z', z);
  assertPositive('v', v);
  assertInRange('c1', c1, 0.5, 1);
  assertNonNegative('massPerM', massPerM);
  assertInRange('beta', beta, 0, Math.PI);
  const Fu = (1000 * Pd) / (z * v);
  const Fc = massPerM * v * v;
  const F1 = (Fu * 1.25) / c1 + Fc;
  const F2 = (Fu * (1.25 - c1)) / c1 + Fc;
  const T0 = 0.9 * ((F1 + F2) / 2);
  const s = 2 * z * Math.sin(beta / 2);
  return { Fu, Fc, F1, F2, T0, shaftMin: s * T0, shaftMax: 1.5 * s * T0 };
}

/**
 * Effective friction coefficient of a V-belt in its groove: μ′ = μ / sin(α/2). The sides of the groove wedge the
 * belt, so the same rubber grips about three times as hard as a flat belt (α = 38°: μ′ ≈ 3.1·μ).
 * @example wedgeFriction(0.3, 38) ≈ 0.92
 */
export function wedgeFriction(mu: number, grooveAngleDeg: number): number {
  assertPositive('mu', mu);
  assertInRange('grooveAngle', grooveAngleDeg, 20, 60);
  return mu / Math.sin((grooveAngleDeg * Math.PI) / 360);
}

/**
 * Euler–Eytelwein: the largest ratio of the tight to the slack side before the belt slips round the pulley,
 * (F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β).
 * @example eulerLimit(0.512, Math.PI) ≈ 5.0
 */
export function eulerLimit(muEff: number, beta: number): number {
  assertPositive('muEff', muEff);
  assertInRange('beta', beta, 0, 2 * Math.PI);
  return Math.exp(muEff * beta);
}
