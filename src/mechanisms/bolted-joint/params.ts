/**
 * Every dimension and number of the bolted joint in one place (mm, N, MPa).
 *
 * World frame: the bolt axis is the Y axis, the head on top. The upper plate lies on y = −15…0, the lower one on
 * y = −30…−15. Under the head and the nut there is a washer each. The numbers of the lesson, the drawings and
 * the readouts are all computed from here with src/core/engineering.
 */
import {
  axialStiffness,
  boltedJointForces,
  boltHead,
  circleArea,
  coarsePitch,
  loadFactor,
  preloadFromYield,
  propertyClass,
  stressArea,
  threadDiameters,
  tighteningTorqueVdi,
} from '../../core/engineering';

/** Hexagon head bolt ISO 4014 – M10 × 50 – 8.8 (partly threaded). */
export const BOLT = {
  thread: 'M10',
  d: 10,
  pitch: coarsePitch('M10'),
  length: 50,
  /** Thread length b = 2·d + 6 for l ≤ 125 mm (ISO 4014). */
  b: 26,
  grade: '8.8',
  head: boltHead('M10', 'hex'),
};

/** Hexagon nut ISO 4032 – M10 – 8: width across flats s, height m. */
export const NUT = { s: 16, m: 8.4 };
/** Plain washer ISO 7089 – 10 – 200 HV: inner d1, outer d2, thickness h. */
export const WASHER = { d1: 10.5, D: 20, h: 2 };
/** Clearance hole ISO 273, medium series, for M10. */
export const HOLE_D = 11;

/** The two clamped plates (steel S235): width along X, depth along Z, thickness along Y. */
export const PLATE = { w: 90, depth: 60, t: 15 };

/** Heights of the faces along the bolt axis (y). */
export const Y = {
  plateTop: 0,
  joint: -PLATE.t,
  plateBottom: -2 * PLATE.t,
  headUnder: WASHER.h,
  headTop: WASHER.h + BOLT.head.k,
  nutTop: -2 * PLATE.t - WASHER.h,
  nutBottom: -2 * PLATE.t - WASHER.h - NUT.m,
  tip: WASHER.h - BOLT.length,
  /** Where the thread starts (b from the tip). */
  threadEnd: WASHER.h - BOLT.length + BOLT.b,
};

/** Clamp length: both plates and both washers. */
export const CLAMP = 2 * PLATE.t + 2 * WASHER.h;

export const STEEL_E = 210000;
export const THREAD = threadDiameters(BOLT.d, BOLT.pitch);
export const AS = stressArea(BOLT.d, BOLT.pitch);
export const STRENGTH = propertyClass(BOLT.grade);
/** Preload for 70 % of the yield strength in the stress area. */
export const PRELOAD = preloadFromYield(STRENGTH.Re, AS, 0.7);
/** Friction in the thread and under the nut (lightly oiled, as delivered) and the mean bearing diameter of the nut. */
export const MU = 0.12;
export const DKM = (NUT.s + HOLE_D) / 2;
export const TORQUE = tighteningTorqueVdi(PRELOAD, BOLT.pitch, THREAD.d2, MU, MU, DKM);

/**
 * Stiffness of the bolt (shank and threaded part in series, the free thread in the clamp counted with the stress
 * area) and of the plates (a substitute cylinder of diameter DA = s + clamp length / 2 under the nut, minus the
 * hole) – a textbook simplification of VDI 2230.
 */
const shankInClamp = Y.headUnder - Y.threadEnd; // 24 mm of the shank inside the clamp
const threadInClamp = CLAMP - shankInClamp;
export const C_BOLT = 1 / (1 / axialStiffness(STEEL_E, circleArea(BOLT.d), shankInClamp) + 1 / axialStiffness(STEEL_E, AS, threadInClamp));
const DA = NUT.s + CLAMP / 2;
export const C_PLATES = axialStiffness(STEEL_E, circleArea(DA) - circleArea(HOLE_D), CLAMP);
export const PHI = loadFactor(C_BOLT, C_PLATES);
/** An external axial load that pulls the plates apart in the example of the joint diagram. */
export const FA = 10000;
export const JOINT = boltedJointForces(PRELOAD, FA, PHI);
