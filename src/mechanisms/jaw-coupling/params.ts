/**
 * Every dimension and number of the jaw coupling in one place (mm, N, N·m, MPa, rad).
 *
 * A 7.5 kW four-pole motor (frame 132, shaft ø38 × 80) drives an end-suction centrifugal pump (shaft ø32) through
 * a flexible jaw coupling: two steel hubs with three jaws each, keyed to the shafts, and a polyurethane spider
 * (92 Shore A) with six legs between the jaws. In one direction of turning three legs carry the torque in
 * compression; the other three take it when the motor turns the other way. The spider lets the shafts be a little
 * out of line and soaks up shocks; without it the metal jaws still drive (the coupling is fail-safe), but knock.
 *
 * World frame: x along the shafts, x = 0 in the middle of the spider, the motor on the left (−x), the pump on the
 * right; y up, the shaft axis 132 mm above the top of the base plate (the shaft height of frame 132). Body frame of
 * the turning parts: local +Z is the shaft axis (world X), local y is world y.
 *
 * The coupling is a representative unbranded size for a ø38 bore: its dimensions, rating and stiffness are
 * estimated from typical catalogue values for jaw couplings of this size, not taken from one maker. The motor and
 * the pump are drawn simplified, with the IEC frame 132 foot dimensions. The numbers of the lesson, the drawings and
 * the readouts are all computed from here.
 */
import {
  couplingTwist,
  elastomerTemperatureFactor,
  keyBearingPressure,
  keyEffectiveLength,
  legTorsionalStiffness,
  misalignmentForce,
  parallelKeyFor,
  requiredCouplingTorque,
  spiderLegForce,
  spiderPressure,
  tangentialSpeed,
  torqueFromPower,
} from '../../core/engineering';

/** The drive: 7.5 kW at 1450 min⁻¹. */
export const POWER_KW = 7.5;
export const RPM = 1450;
/** Starting torque of the motor as a multiple of its rated torque (a typical IE3 four-pole motor, estimated). */
export const START_RATIO = 2.3;
/** Operating factor of an electric motor on a centrifugal pump: smooth running, light starts. */
export const KA_PUMP = 1.25;
/** Temperature round the coupling under its guard, °C. */
export const TEMP_C = 40;

/** Shaft axis height above the top of the base plate (IEC frame 132). */
export const AXIS_H = 132;

/** The coupling, an unbranded size for bores up to ø40 (estimated, typical catalogue values). */
export const COUPLING = {
  /** Outside diameter of the hubs and the jaws. */
  D: 80,
  /** Length of each hub from its outer face to the face its jaws stand on. */
  hubL: 45,
  /** Distance between the two jaw-side hub faces (the spider zone). */
  E: 26,
  /** Gap between the tip of a jaw and the face of the other hub. */
  s: 3,
  /** Jaws per hub; the spider has twice as many legs. */
  jaws: 3,
  /** Radii of the jaw faces: inner and outer. */
  jawRi: 26,
  jawRo: 40,
  /** Angle a jaw spans; the leg fills the rest of each 60° step. */
  jawDeg: 36,
  /** Rated torque T_KN and maximum torque T_Kmax of the coupling with a 92 Shore A spider, N·m. */
  TKN: 190,
  TKmax: 380,
  /** Largest speed of this size, min⁻¹. */
  nMax: 6000,
  /** Largest bore. */
  boreMax: 40,
};

/** The spider: polyurethane 92 Shore A, a ring in the middle and six legs (estimated compression modulus). */
export const SPIDER = { E: 35, ringRi: 21, ringRo: 26, shore: 92 };

/** Misalignment the coupling takes at 1500 min⁻¹: radial (mm), angular (°), axial (mm) – estimated, typical values. */
export const ALLOW = { radial: 0.17, angularDeg: 0.9, axial: 1.6 };
/** Radial stiffness of the coupling (estimated): the force on the bearings per mm of offset, N/mm. */
export const C_RADIAL = 1500;

/** Spider hardness: the model's 92 Shore A, or 98 Shore A (stiffer, carries more, damps less). */
export type Shore = 92 | 98;
export interface SpiderGrade {
  /** Compression modulus, MPa. */
  E: number;
  /** Rated and maximum torque of the size with this spider, N·m. */
  TKN: number;
  TKmax: number;
  /** Radial stiffness, N/mm. */
  Cr: number;
  /** Misalignment taken at 1500 min⁻¹: radial mm, angular °. */
  radial: number;
  angularDeg: number;
  color: string;
}
/** The two spiders of the size (estimated, typical catalogue ratios: 98 Shore A carries about 1.7 times as much). */
export const SPIDER_GRADES: Record<Shore, SpiderGrade> = {
  92: { E: SPIDER.E, TKN: COUPLING.TKN, TKmax: COUPLING.TKmax, Cr: C_RADIAL, radial: ALLOW.radial, angularDeg: ALLOW.angularDeg, color: '#d9542f' },
  98: { E: 62, TKN: 320, TKmax: 640, Cr: 2700, radial: 0.12, angularDeg: 0.8, color: '#9c2a3a' },
};
/** Speeds of the lab: a six-, a four- and a two-pole motor. */
export const RPMS = [960, 1450, 2900];
/** Operating factors of the lab: smooth (fan) to heavy shocks (crusher). */
export const KAS = [1, 1.25, 1.5, 1.75, 2];

/**
 * The misalignment the coupling takes falls with the speed – the legs flex once a turn and warm up. Catalogue
 * tables give about 1.4 at 750 min⁻¹, 1.0 at 1500 and 0.7 at 3000 times the value for 1500 min⁻¹, close to √(1500/n).
 */
export const misalignmentSpeedFactor = (rpm: number): number => Math.min(1.4, Math.sqrt(1500 / rpm));

/** Bores: the motor shaft ø38 and the pump shaft ø32, both k6 in H7 hubs. */
export const BORE = { motor: 38, pump: 32 };
/** Parallel keys form A, as long as the hub allows. */
export const KEY_LENGTH = 36;
export const KEY_MOTOR = { ...parallelKeyFor(BORE.motor), L: KEY_LENGTH };
export const KEY_PUMP = { ...parallelKeyFor(BORE.pump), L: KEY_LENGTH };
/** Allowed bearing pressure on the keys in the steel hubs, MPa. */
export const P_ALLOW_KEY = 100;
/** Set screws M8 over the keys, one in each hub. */
export const SET_SCREW = { d: 8, torque: 10 };

/** Axial positions (world x). */
export const X = {
  hubA0: -COUPLING.E / 2 - COUPLING.hubL,
  hubA1: -COUPLING.E / 2,
  hubB0: COUPLING.E / 2,
  hubB1: COUPLING.E / 2 + COUPLING.hubL,
  /** Tips of the jaws of hub A (they reach into the zone of hub B) and of hub B. */
  jawA: COUPLING.E / 2 - COUPLING.s,
  jawB: -(COUPLING.E / 2 - COUPLING.s),
  /** The spider legs: 1.5 mm off the hub faces on both sides. */
  spider0: -COUPLING.E / 2 + 1.5,
  spider1: COUPLING.E / 2 - 1.5,
  /** The motor shaft: from its shoulder at the end shield to its end, 2 mm short of the hub face. */
  motorShoulder: -95,
  motorShaftEnd: -COUPLING.E / 2 - 2,
  /** The pump shaft: its end 2 mm short of the hub face, the ø40 step where it enters the bearing bracket. */
  pumpShaftEnd: COUPLING.E / 2 + 2,
  pumpStep: 75,
  /** The keys, each in the middle of its hub. */
  keyA: -COUPLING.E / 2 - COUPLING.hubL / 2,
  keyB: COUPLING.E / 2 + COUPLING.hubL / 2,
};

/** Simplified motor, IEC frame 132M, four poles: foot holes A × B 216 × 178, C = 89 from the shaft shoulder. */
export const MOTOR = {
  face: X.motorShoulder,
  shieldL: 40,
  bodyR: 112,
  finH: 9,
  fins: 24,
  bodyL: 260,
  fanL: 75,
  footA: 216,
  footB: 178,
  footC: 89,
  footH: 18,
};

/** Simplified end-suction pump: a bearing bracket with its foot, the volute casing, suction and discharge nozzles. */
export const PUMP = {
  seal0: X.pumpStep,
  bracket0: 85,
  bracket1: 240,
  bracketR: 55,
  casing0: 240,
  casing1: 300,
  casingR: 118,
  suctionR: 40,
  dischargeR: 32,
};

/** The base plate under both machines, and the guard over the coupling (EN ISO 14120). */
export const BASE = { x0: -500, x1: 380, w: 300, t: 20 };
export const GUARD = { x0: -80, x1: 80, R: 72, t: 1.5 };

// ── The configurable drive (parameter lab and the analysis tools of the Model tab) ─────────────────────────

export interface CouplingConfig {
  /** kW */
  power: number;
  /** min⁻¹ */
  rpm: number;
  /** Operating factor of the driving and the driven machine. */
  KA: number;
  /** Temperature at the spider, °C. */
  tempC: number;
  /** Radial offset of the two shafts, mm. */
  radial: number;
  /** Hardness of the spider. */
  shore: Shore;
}

export const DEFAULT_CONFIG: CouplingConfig = { power: POWER_KW, rpm: RPM, KA: KA_PUMP, tempC: TEMP_C, radial: 0, shore: 92 };

/** Mean radius, radial height and overlap of the jaws, and the width of a leg on the mean radius. */
export const RM = (COUPLING.jawRi + COUPLING.jawRo) / 2;
export const JAW_H = COUPLING.jawRo - COUPLING.jawRi;
export const OVERLAP = 2 * (COUPLING.E - COUPLING.s) - COUPLING.E;
export const LEG_W = (2 * Math.PI * RM * (360 / (2 * COUPLING.jaws) - COUPLING.jawDeg)) / 360;

/** Everything the lab and the tools show for one configuration. */
export function analyse(cfg: CouplingConfig) {
  const T = torqueFromPower(cfg.power, cfg.rpm);
  const St = elastomerTemperatureFactor(cfg.tempC);
  const Treq = requiredCouplingTorque(T, cfg.KA, St);
  const Tstart = START_RATIO * T;
  const z = COUPLING.jaws;
  const grade = SPIDER_GRADES[cfg.shore];
  const CT = legTorsionalStiffness(grade.E, JAW_H, OVERLAP, LEG_W, z, RM);
  const twist = couplingTwist(T, CT);
  const lwA = keyEffectiveLength(KEY_MOTOR.L, KEY_MOTOR.b, 'A');
  const lwB = keyEffectiveLength(KEY_PUMP.L, KEY_PUMP.b, 'A');
  return {
    cfg,
    grade,
    T,
    St,
    Treq,
    Tstart,
    /** The rated torque against the torque needed, and the maximum against the start with the temperature. */
    safety: grade.TKN / Treq,
    startSafety: grade.TKmax / (Tstart * St),
    legF: spiderLegForce(T, z, RM),
    p: spiderPressure(T, z, RM, JAW_H, OVERLAP),
    /** Pressure on the legs at the rated torque: what the spider is made for. */
    pRated: spiderPressure(grade.TKN, z, RM, JAW_H, OVERLAP),
    CT,
    twist,
    /** How far each loaded leg is squeezed, mm. */
    squeeze: twist * RM,
    keyMotorP: keyBearingPressure(T, BORE.motor, KEY_MOTOR.h, KEY_MOTOR.t1, lwA),
    keyPumpP: keyBearingPressure(T, BORE.pump, KEY_PUMP.h, KEY_PUMP.t1, lwB),
    /** Peripheral speed of the jaws, m/s. */
    v: tangentialSpeed(COUPLING.D, cfg.rpm),
    /** Force the radial offset puts on the bearings of the motor and the pump, N. */
    Fmis: misalignmentForce(grade.Cr, cfg.radial),
    /** The radial and angular offset the spider takes at this speed. */
    allowRadial: grade.radial * misalignmentSpeedFactor(cfg.rpm),
    allowAngularDeg: grade.angularDeg * misalignmentSpeedFactor(cfg.rpm),
  };
}

export type CouplingJoint = ReturnType<typeof analyse>;

/** The model's own numbers. */
export const J0 = analyse(DEFAULT_CONFIG);
