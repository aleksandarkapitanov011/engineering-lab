/**
 * Metric threaded fasteners: ISO coarse pitches, stress area, property classes and tightening torque.
 * Units: mm, N, MPa, N·m. Pure logic.
 */
import type { BoltHeadDims, BoltSpec } from './specs';
import { assertInRange, assertNonNegative, assertPositive, nmmToNm } from './units';

/** ISO metric coarse thread pitches, mm (ISO 261 / ISO 262, preferred sizes of the first choice). */
export const COARSE_PITCH: Readonly<Record<string, number>> = {
  M3: 0.5,
  M4: 0.7,
  M5: 0.8,
  M6: 1,
  M8: 1.25,
  M10: 1.5,
  M12: 1.75,
  M16: 2,
  M20: 2.5,
  M24: 3,
  M30: 3.5,
  M36: 4,
};

/** Coarse pitch of a size such as 'M8'. Throws for a size not in the table. */
export function coarsePitch(size: string): number {
  const p = COARSE_PITCH[size];
  if (p === undefined) throw new RangeError(`no coarse pitch for ${size}`);
  return p;
}

/**
 * Tensile stress area As = π/4 · (d − 0.9382·P)², mm² (ISO 898-1).
 * @example stressArea(8, 1.25) ≈ 36.6 mm²
 */
export function stressArea(d: number, pitch: number): number {
  assertPositive('d', d);
  assertPositive('pitch', pitch);
  const ds = d - 0.9382 * pitch;
  if (ds <= 0) throw new RangeError(`pitch ${pitch} too large for d ${d}`);
  return (Math.PI / 4) * ds * ds;
}

/**
 * Nominal strengths from the property class marking a.b of ISO 898-1: Rm = 100·a MPa, ReL (or Rp0.2) = 10·a·b MPa.
 * @example propertyClass('8.8') = { Rm: 800, Re: 640 }
 */
export function propertyClass(grade: string): { Rm: number; Re: number } {
  const m = /^(\d{1,2})\.(\d)$/.exec(grade);
  if (!m) throw new RangeError(`not a property class: ${grade}`);
  const a = Number(m[1]);
  const b = Number(m[2]);
  return { Rm: 100 * a, Re: 10 * a * b };
}

/**
 * Tightening torque from the short-form relation T = K·F·d (K: nut factor, typically about 0.2 for dry
 * steel, lower when lubricated; it must be chosen, not assumed).
 * @param preloadN N @param d nominal diameter, mm @returns N·m
 * @example tighteningTorque(10000, 8, 0.2) = 16 N·m
 */
export function tighteningTorque(preloadN: number, d: number, nutFactor: number): number {
  assertPositive('preloadN', preloadN);
  assertPositive('d', d);
  assertInRange('nutFactor', nutFactor, 0.05, 0.5);
  return nmmToNm(nutFactor * preloadN * d);
}

// ---------------------------------------------------------------- head geometry

const ISO_4017 = 'ISO 4017:2022, Table 1 (product grade A)';
const ISO_4762 = 'ISO 4762:2004, Table 1';

/**
 * Hexagon head screws: width across flats s (nom. = max.) and head height k (nom.), mm.
 * Only the sizes checked against the standard's table are listed; add others with their source.
 */
export const HEX_HEAD: Readonly<Record<string, BoltHeadDims>> = {
  M3: { s: 5.5, k: 2, source: ISO_4017 },
  M4: { s: 7, k: 2.8, source: ISO_4017 },
  M5: { s: 8, k: 3.5, source: ISO_4017 },
  M6: { s: 10, k: 4, source: ISO_4017 },
  M8: { s: 13, k: 5.3, source: ISO_4017 },
  M10: { s: 16, k: 6.4, source: ISO_4017 },
  M12: { s: 18, k: 7.5, source: ISO_4017 },
};

/**
 * Hexagon socket head cap screws: head diameter dk (max., plain head), head height k (max.),
 * key size s (nom.) and socket depth t (min.), mm. Checked against the standard's table.
 */
export const SOCKET_HEAD: Readonly<Record<string, BoltHeadDims>> = {
  M3: { dk: 5.5, k: 3, socketS: 2.5, socketT: 1.3, source: ISO_4762 },
  M4: { dk: 7, k: 4, socketS: 3, socketT: 2, source: ISO_4762 },
  M5: { dk: 8.5, k: 5, socketS: 4, socketT: 2.5, source: ISO_4762 },
  M6: { dk: 10, k: 6, socketS: 5, socketT: 3, source: ISO_4762 },
  M8: { dk: 13, k: 8, socketS: 6, socketT: 4, source: ISO_4762 },
  M10: { dk: 16, k: 10, socketS: 8, socketT: 5, source: ISO_4762 },
  M12: { dk: 18, k: 12, socketS: 10, socketT: 6, source: ISO_4762 },
};

/** Verified head dimensions of a standard size, e.g. boltHead('M8', 'socket'). Throws when not tabulated. */
export function boltHead(size: string, head: 'hex' | 'socket'): BoltHeadDims {
  const dims = (head === 'hex' ? HEX_HEAD : SOCKET_HEAD)[size];
  if (!dims) throw new RangeError(`no verified ${head} head dimensions for ${size}`);
  return dims;
}

/** What is wrong with the head geometry of a bolt spec (empty when it is absent or consistent). */
export function boltHeadProblems(spec: BoltSpec): string[] {
  const h = spec.headDims;
  if (!h) return [];
  const out: string[] = [];
  const at = `${spec.thread} ${spec.head} head`;
  for (const [key, v] of Object.entries(h)) {
    if (key !== 'source' && !(typeof v === 'number' && Number.isFinite(v) && v > 0)) out.push(`${at}: ${key} must be a positive number`);
  }
  if (!h.source?.trim()) out.push(`${at}: name the source of the dimensions`);
  if (spec.head === 'hex') {
    if (h.s === undefined) out.push(`${at}: needs the width across flats s`);
    else if (h.s <= spec.d) out.push(`${at}: s ${h.s} must exceed the thread diameter ${spec.d}`);
  }
  if (spec.head === 'socket') {
    if (h.dk === undefined || h.socketS === undefined || h.socketT === undefined) out.push(`${at}: needs dk, socketS and socketT`);
    else {
      if (h.dk <= spec.d) out.push(`${at}: dk ${h.dk} must exceed the thread diameter ${spec.d}`);
      // The socket's corners (across corners = s / cos 30°) must stay inside the head.
      if (h.socketS / Math.cos(Math.PI / 6) >= h.dk) out.push(`${at}: socket ${h.socketS} does not fit in dk ${h.dk}`);
      if (h.socketT >= h.k) out.push(`${at}: socket depth ${h.socketT} must be less than the head height ${h.k}`);
    }
  }
  return out;
}

// ---------------------------------------------------------------- thread geometry and the bolted joint

/**
 * Diameters of the ISO metric basic profile (ISO 68-1, 60° flanks): fundamental triangle height H = 0.866·P,
 * pitch diameter d2 = d − 0.6495·P, nut minor diameter D1 = d − 1.0825·P, bolt minor diameter
 * d3 = d − 1.2269·P (with the root radius of ISO 965). Units: mm.
 * @example threadDiameters(10, 1.5) → d2 = 9.026, d3 = 8.160, D1 = 8.376
 */
export function threadDiameters(d: number, pitch: number): { H: number; d2: number; d3: number; D1: number } {
  assertPositive('d', d);
  assertPositive('pitch', pitch);
  const out = { H: 0.866025 * pitch, d2: d - 0.649519 * pitch, d3: d - 1.226869 * pitch, D1: d - 1.082532 * pitch };
  if (out.d3 <= 0) throw new RangeError(`pitch ${pitch} too large for d ${d}`);
  return out;
}

/**
 * Lead angle of a single-start thread on the pitch diameter: φ = atan(P / (π·d2)), degrees.
 * @example leadAngle(1.5, 9.026) ≈ 3.03°
 */
export function leadAngle(pitch: number, d2: number): number {
  assertPositive('pitch', pitch);
  assertPositive('d2', d2);
  return (Math.atan(pitch / (Math.PI * d2)) * 180) / Math.PI;
}

/**
 * Friction angle of a thread with flank angle 2·β (60° metric): ρ′ = atan(μ / cos β), degrees. The thread is
 * self-locking under a steady load when the lead angle is smaller than ρ′.
 * @example threadFrictionAngle(0.12) ≈ 7.89°
 */
export function threadFrictionAngle(mu: number, flankAngleDeg = 60): number {
  assertInRange('mu', mu, 0.01, 1);
  const beta = (flankAngleDeg / 2) * (Math.PI / 180);
  return (Math.atan(mu / Math.cos(beta)) * 180) / Math.PI;
}

/**
 * Preload for a share ν of the yield strength used by the tensile stress alone: Fv = ν·Re·As, N.
 * A simplified sizing rule (the torsion from tightening uses the rest); ν ≈ 0.7 is common.
 * @example preloadFromYield(640, 58, 0.7) ≈ 25 984 N
 */
export function preloadFromYield(Re: number, As: number, nu = 0.7): number {
  assertPositive('Re', Re);
  assertPositive('As', As);
  assertInRange('nu', nu, 0.1, 1);
  return nu * Re * As;
}

/**
 * Tightening torque split into its parts (VDI 2230): T = F·(0.16·P + 0.58·μG·d2 + μK·DKm/2).
 * The first term stretches the bolt, the second turns the thread against friction, the third turns the
 * head or nut on its bearing face (DKm: mean diameter of that face).
 * @param F preload, N @returns N·m
 * @example tighteningTorqueVdi(25000, 1.5, 9.026, 0.12, 0.12, 13.25) ≈ 41.6 N·m
 */
export function tighteningTorqueVdi(F: number, pitch: number, d2: number, muThread: number, muHead: number, DKm: number): number {
  assertPositive('F', F);
  assertPositive('pitch', pitch);
  assertPositive('d2', d2);
  assertInRange('muThread', muThread, 0.02, 0.5);
  assertInRange('muHead', muHead, 0.02, 0.5);
  assertPositive('DKm', DKm);
  return nmmToNm(F * (0.16 * pitch + 0.58 * muThread * d2 + (muHead * DKm) / 2));
}

/** Axial stiffness of a bar: c = E·A / L, N/mm (E in MPa, A in mm², L in mm). */
export function axialStiffness(E: number, A: number, L: number): number {
  assertPositive('E', E);
  assertPositive('A', A);
  assertPositive('L', L);
  return (E * A) / L;
}

/**
 * Load factor of a bolted joint, Φ = cB / (cB + cP): the share of an external axial load that reaches the bolt
 * (cB bolt stiffness, cP stiffness of the clamped parts; load applied under the head and the nut).
 * @example loadFactor(200000, 1000000) ≈ 0.1667
 */
export function loadFactor(cBolt: number, cParts: number): number {
  assertPositive('cBolt', cBolt);
  assertPositive('cParts', cParts);
  return cBolt / (cBolt + cParts);
}

/**
 * Forces in a preloaded bolted joint under an external axial load FA (the joint diagram):
 * extra bolt force FSA = Φ·FA, bolt force FS = Fv + FSA, residual clamp force FK = Fv − (1 − Φ)·FA.
 * The joint opens when FK reaches zero. Units: N.
 */
export function boltedJointForces(preload: number, FA: number, phi: number): { FSA: number; FS: number; FK: number; opens: boolean } {
  assertPositive('preload', preload);
  assertNonNegative('FA', FA);
  assertInRange('phi', phi, 0, 1);
  const FSA = phi * FA;
  const FK = preload - (1 - phi) * FA;
  return { FSA, FS: preload + FSA, FK, opens: FK <= 0 };
}

/**
 * Preload reached with a tightening torque (the inverse of tighteningTorqueVdi), N.
 * @param T tightening torque, N·m
 * @example preloadFromTorque(41.6, 1.5, 9.026, 0.12, 0.12, 13.25) ≈ 25 000 N
 */
export function preloadFromTorque(T: number, pitch: number, d2: number, muThread: number, muHead: number, DKm: number): number {
  assertPositive('T', T);
  const perNewton = tighteningTorqueVdi(1, pitch, d2, muThread, muHead, DKm); // N·m for 1 N
  return T / perNewton;
}

/**
 * Stresses in the bolt right after tightening (VDI 2230): tension σM = Fv / As, torsion from the thread torque
 * MG = Fv·(0.16·P + 0.58·μG·d2) on the stress diameter ds = d − 0.9382·P (Wp = π·ds³ / 16) and the equivalent
 * stress σred = √(σM² + 3·τ²). Units: N, mm, MPa.
 * @example tighteningStresses(25984, 10, 1.5, 9.026, 0.12) → σM ≈ 448, τ ≈ 181, σred ≈ 547
 */
export function tighteningStresses(Fv: number, d: number, pitch: number, d2: number, muThread: number): { sigma: number; tau: number; sigmaRed: number } {
  assertPositive('Fv', Fv);
  assertInRange('muThread', muThread, 0.02, 0.5);
  const ds = d - 0.9382 * pitch;
  const sigma = Fv / stressArea(d, pitch);
  const MG = Fv * (0.16 * pitch + 0.58 * muThread * d2);
  const tau = MG / ((Math.PI * ds ** 3) / 16);
  return { sigma, tau, sigmaRed: Math.sqrt(sigma * sigma + 3 * tau * tau) };
}

/**
 * Endurance limit (stress amplitude) of a thread rolled before heat treatment, VDI 2230:
 * σASV = 0.85·(150 / d + 45) MPa, for d up to about 40 mm. It hardly depends on the property class.
 * @example threadFatigueLimit(10) ≈ 51 MPa
 */
export function threadFatigueLimit(d: number): number {
  assertInRange('d', d, 3, 40);
  return 0.85 * (150 / d + 45);
}

/**
 * Surface pressure under a bearing face (a washer, a head or a nut): p = F / (π/4·(dw² − dh²)), MPa.
 * dw: outer diameter of the bearing face, dh: the hole.
 * @example bearingPressure(26000, 20, 11) ≈ 118 MPa
 */
export function bearingPressure(F: number, dw: number, dh: number): number {
  assertNonNegative('F', F);
  assertPositive('dw', dw);
  assertNonNegative('dh', dh);
  if (dh >= dw) throw new RangeError(`hole ${dh} must be smaller than the bearing face ${dw}`);
  return F / ((Math.PI / 4) * (dw * dw - dh * dh));
}

/**
 * Preload lost when the surfaces of the joint settle (embedding, VDI 2230): ΔFz = fz·cB·cP / (cB + cP), N.
 * fz: total embedding, mm (a few micrometres for each pair of faces).
 * @example preloadLossFromEmbedding(0.011, 400000, 2000000) ≈ 3667 N
 */
export function preloadLossFromEmbedding(fz: number, cBolt: number, cParts: number): number {
  assertNonNegative('fz', fz);
  assertPositive('cBolt', cBolt);
  assertPositive('cParts', cParts);
  return (fz * cBolt * cParts) / (cBolt + cParts);
}

/**
 * Bending stress in a bolt whose bearing face is tilted by an angle α: the bolt is forced to bend by α over its
 * clamp length lk, σb = E·d·α / (2·lk) (an upper estimate: the clamped parts are taken as rigid). α in degrees.
 * @example tiltBendingStress(210000, 10, 0.5, 34) ≈ 270 MPa
 */
export function tiltBendingStress(E: number, d: number, alphaDeg: number, lk: number): number {
  assertPositive('E', E);
  assertPositive('d', d);
  assertNonNegative('alphaDeg', alphaDeg);
  assertPositive('lk', lk);
  return (E * d * ((alphaDeg * Math.PI) / 180)) / (2 * lk);
}

/**
 * How the load is shared by the engaged turns of a nut on a bolt in tension, from the bearing face inward
 * (an approximate exponential fall: share_i ∝ e^(−λ·i), λ = 0.35, which gives the handbook result that the
 * first turn carries about a third). `turns` may be fractional (m / P); the last, partial turn counts in part.
 * @example threadLoadShares(5.6)[0] ≈ 0.34
 */
export function threadLoadShares(turns: number, lambda = 0.35): number[] {
  assertInRange('turns', turns, 1, 40);
  assertInRange('lambda', lambda, 0, 3);
  const n = Math.ceil(turns - 1e-9);
  const w = Array.from({ length: n }, (_, i) => Math.exp(-lambda * i) * Math.min(1, turns - i));
  const sum = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / sum);
}

/**
 * Mean pressure on the thread flanks: p = F / (π·d2·H1·m/P), MPa, with the flank overlap H1 = 0.5413·P
 * (ISO 68-1) and m/P engaged turns.
 * @example flankPressure(25984, 9.026, 1.5, 8.4) ≈ 201 MPa
 */
export function flankPressure(F: number, d2: number, pitch: number, engagedLength: number): number {
  assertNonNegative('F', F);
  assertPositive('d2', d2);
  assertPositive('pitch', pitch);
  assertPositive('engagedLength', engagedLength);
  const H1 = 0.541266 * pitch;
  return F / (Math.PI * d2 * H1 * (engagedLength / pitch));
}

/**
 * Scatter of the preload for a tightening method with the tightening factor αA = Fmax / Fmin (VDI 2230: about
 * 1.2 for angle- or yield-controlled tightening, 1.6 for a torque wrench, 2.5 to 4 for an impact wrench or by
 * feel), around the mean preload Fmean = (Fmin + Fmax) / 2. Units: N.
 * @example preloadScatter(26000, 1.6) → { min: 20 000, max: 32 000 }
 */
export function preloadScatter(Fmean: number, alphaA: number): { min: number; max: number } {
  assertPositive('Fmean', Fmean);
  assertInRange('alphaA', alphaA, 1, 5);
  return { min: (2 * Fmean) / (1 + alphaA), max: (2 * alphaA * Fmean) / (1 + alphaA) };
}
