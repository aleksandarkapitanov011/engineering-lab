/**
 * Every dimension and number of the bolted joint in one place (mm, N, MPa).
 *
 * World frame: the bolt axis is the Y axis, the head on top. The upper plate lies on y = −15…0, the lower one on
 * y = −30…−15. Under the head and the nut there is a washer each. The numbers of the lesson, the drawings and
 * the readouts are all computed from here with src/core/engineering.
 *
 * The model shows M10 – 8.8; the parameter lab of the Model tab builds the same joint for M8 and M12, other
 * property classes, frictions and tightening torques (`geometryFor`, `analyse`).
 */
import {
  axialStiffness,
  boltedJointForces,
  boltHead,
  circleArea,
  coarsePitch,
  loadFactor,
  preloadFromTorque,
  preloadFromYield,
  propertyClass,
  stressArea,
  threadDiameters,
  tighteningStresses,
  tighteningTorqueVdi,
} from '../../core/engineering';

/** The sizes the lab offers, with their standard nut, washer and clearance hole. */
const SIZES = {
  /** Nut ISO 4032 (s, m max., bearing face dw min.), washer ISO 7089 (d1, D, h), hole ISO 273 medium, bolt l and b. */
  8: { nut: { s: 13, m: 6.8, dw: 11.6 }, washer: { d1: 8.4, D: 16, h: 1.6 }, hole: 9, l: 45 },
  10: { nut: { s: 16, m: 8.4, dw: 14.6 }, washer: { d1: 10.5, D: 20, h: 2 }, hole: 11, l: 50 },
  12: { nut: { s: 18, m: 10.8, dw: 16.6 }, washer: { d1: 13, D: 24, h: 2.5 }, hole: 13.5, l: 55 },
} as const;

export type BoltSize = keyof typeof SIZES;
export const BOLT_SIZES: BoltSize[] = [8, 10, 12];

/** The two clamped plates (steel S235): width along X, depth along Z, thickness along Y. */
export const PLATE = { w: 90, depth: 60, t: 15 };

/** Geometry of the joint with a bolt of nominal diameter d (the plates stay the same). */
export function geometryFor(d: BoltSize) {
  const z = SIZES[d];
  const thread = `M${d}`;
  /** Hexagon head bolt ISO 4014, partly threaded: thread length b = 2·d + 6 for l ≤ 125 mm. */
  const bolt = { thread, d, pitch: coarsePitch(thread), length: z.l, b: 2 * d + 6, head: boltHead(thread, 'hex') };
  const nut = { s: z.nut.s, m: z.nut.m, dw: z.nut.dw };
  const washer = { ...z.washer };
  /** Heights of the faces along the bolt axis (y). */
  const y = {
    plateTop: 0,
    joint: -PLATE.t,
    plateBottom: -2 * PLATE.t,
    headUnder: washer.h,
    headTop: washer.h + bolt.head.k,
    nutTop: -2 * PLATE.t - washer.h,
    nutBottom: -2 * PLATE.t - washer.h - nut.m,
    tip: washer.h - bolt.length,
    /** Where the thread starts (b from the tip). */
    threadEnd: washer.h - bolt.length + bolt.b,
  };
  return { bolt, nut, washer, hole: z.hole, y, clamp: 2 * PLATE.t + 2 * washer.h };
}
export type Geometry = ReturnType<typeof geometryFor>;

export const STEEL_E = 210000;

/**
 * Stiffness of the bolt (shank and threaded part in series, the free thread in the clamp counted with the stress
 * area) and of the plates (a substitute cylinder of diameter DA = s + clamp length / 2 under the nut, minus the
 * hole) – a textbook simplification of VDI 2230.
 */
export function stiffness(g: Geometry): { cBolt: number; cPlates: number; phi: number } {
  const As = stressArea(g.bolt.d, g.bolt.pitch);
  const shankInClamp = g.y.headUnder - g.y.threadEnd;
  const threadInClamp = g.clamp - shankInClamp;
  const cBolt = 1 / (1 / axialStiffness(STEEL_E, circleArea(g.bolt.d), shankInClamp) + 1 / axialStiffness(STEEL_E, As, threadInClamp));
  const DA = g.nut.s + g.clamp / 2;
  const cPlates = axialStiffness(STEEL_E, circleArea(DA) - circleArea(g.hole), g.clamp);
  return { cBolt, cPlates, phi: loadFactor(cBolt, cPlates) };
}

/** What the lab sets: nominal diameter, property class (e.g. 8.8), friction μ (thread and nut face), torque, N·m. */
export interface JointConfig {
  d: BoltSize;
  grade: number;
  mu: number;
  torque: number;
}

/** Property class as the marking a.b, e.g. 10.9 → '10.9'. */
export const gradeName = (grade: number): string => grade.toFixed(1);

/** The joint of a configuration: geometry, strengths, the preload its torque gives, the stresses and stiffness. */
export function analyse(cfg: JointConfig) {
  const g = geometryFor(cfg.d);
  const thread = threadDiameters(g.bolt.d, g.bolt.pitch);
  const As = stressArea(g.bolt.d, g.bolt.pitch);
  const strength = propertyClass(gradeName(cfg.grade));
  /** Mean diameter of the nut’s bearing face. */
  const DKm = (g.nut.s + g.hole) / 2;
  const preload = preloadFromTorque(cfg.torque, g.bolt.pitch, thread.d2, cfg.mu, cfg.mu, DKm);
  const stresses = tighteningStresses(preload, g.bolt.d, g.bolt.pitch, thread.d2, cfg.mu);
  /** The share of the torque that stretches the bolt (the rest is friction in the thread and under the nut). */
  const usefulShare = (0.16 * g.bolt.pitch) / (0.16 * g.bolt.pitch + 0.58 * cfg.mu * thread.d2 + (cfg.mu * DKm) / 2);
  return {
    cfg,
    g,
    thread,
    As,
    strength,
    DKm,
    preload,
    ...stresses,
    /** Utilisation of the yield strength by the equivalent stress after tightening. */
    utilisation: stresses.sigmaRed / strength.Re,
    usefulShare,
    ...stiffness(g),
  };
}
export type Joint = ReturnType<typeof analyse>;

// ---------------------------------------------------------------- the model: M10 × 50 – 8.8

const G = geometryFor(10);
/** Hexagon head bolt ISO 4014 – M10 × 50 – 8.8 (partly threaded). */
export const BOLT = { ...G.bolt, grade: '8.8' };
/** Hexagon nut ISO 4032 – M10 – 8: width across flats s, height m. */
export const NUT = G.nut;
/** Plain washer ISO 7089 – 10 – 200 HV: inner d1, outer d2, thickness h. */
export const WASHER = G.washer;
/** Clearance hole ISO 273, medium series, for M10. */
export const HOLE_D = G.hole;
/** Heights of the faces along the bolt axis (y). */
export const Y = G.y;
/** Clamp length: both plates and both washers. */
export const CLAMP = G.clamp;

export const THREAD = threadDiameters(BOLT.d, BOLT.pitch);
export const AS = stressArea(BOLT.d, BOLT.pitch);
export const STRENGTH = propertyClass(BOLT.grade);
/** Preload for 70 % of the yield strength in the stress area. */
export const PRELOAD = preloadFromYield(STRENGTH.Re, AS, 0.7);
/** Friction in the thread and under the nut (lightly oiled, as delivered) and the mean bearing diameter of the nut. */
export const MU = 0.12;
export const DKM = (NUT.s + HOLE_D) / 2;
export const TORQUE = tighteningTorqueVdi(PRELOAD, BOLT.pitch, THREAD.d2, MU, MU, DKM);

const S = stiffness(G);
export const C_BOLT = S.cBolt;
export const C_PLATES = S.cPlates;
export const PHI = S.phi;
/** An external axial load that pulls the plates apart in the example of the joint diagram. */
export const FA = 10000;
export const JOINT = boltedJointForces(PRELOAD, FA, PHI);

/** The model’s configuration (its torque gives exactly PRELOAD). */
export const DEFAULT_CONFIG: JointConfig = { d: 10, grade: 8.8, mu: MU, torque: TORQUE };
