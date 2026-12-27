/**
 * Every dimension and number of the shaft on two bearings in one place (mm, N, N·m, MPa).
 *
 * A stepped C45 shaft turns in two ball bearings 6207 in two pedestals 120 mm apart and carries a spur gear
 * m = 3, z = 27 between them, 40 mm from bearing A. The motor drives the left end through a coupling (only its key
 * is shown); the gear passes the torque on. The gear's tooth force bends the shaft, the torque twists it. Body
 * frame of the shaft: local +Z is the shaft axis, which is the world X axis; z = 0 is the middle of bearing A.
 * The numbers of the lesson, the drawings and the readouts are all computed from here.
 */
import {
  criticalSpeed,
  keyBearingPressure,
  minShaftDiameterBendingTorsion,
  parallelKeyFor,
  pitchDiameter,
  pointLoadDeflection,
  pointLoadSlopes,
  shaftBendingStress,
  shaftTorsionStress,
  simplySupportedPointLoad,
  toothForces,
  torqueFromPower,
  vonMisesBendingTorsion,
  type ParallelKeySize,
} from '../../core/engineering';

/** The drive: a 7.5 kW motor at 720 min⁻¹. */
export const POWER_KW = 7.5;
export const RPM = 720;
export const TORQUE = torqueFromPower(POWER_KW, RPM);

/** Spur gear m = 3, z = 27 (steel), face width 30, on the ø40 seat. */
export const GEAR = { m: 3, z: 27, b: 30, alphaDeg: 20 };
export const GEAR_D = pitchDiameter(GEAR.m, GEAR.z);
export const TOOTH = toothForces(TORQUE, GEAR_D, GEAR.alphaDeg);
/** The resultant of the tangential and the radial tooth force: it bends the shaft. */
export const F = Math.hypot(TOOTH.Ft, TOOTH.Fr);

/** Span between the bearings and the gear position from bearing A. */
export const SPAN = 120;
export const A = 40;
export const BEAM = simplySupportedPointLoad(F, A, SPAN);

/** Diameters of the steps. */
export const DIA = { coupling: 30, bearing: 35, collar: 44, seat: 40, groove: 33 };

/** Positions along the shaft axis (local z of the shaft body = world x); 0 = middle of bearing A. */
export const Z = {
  shaftStart: -70,
  step1: -25,
  collar0: 8.5,
  collar1: 25,
  step4: 111.5,
  groove0: 128.5,
  groove1: 130.1,
  shaftEnd: 133,
  couplingKey0: -63,
  couplingKey1: -31,
  gearKey0: 28,
  gearKey1: 52,
  gear0: 25,
  gear1: 55,
  bearingA: 0,
  bearingB: SPAN,
};

/** Ball bearings 6207 (ISO 15): d × D × B, 9 balls of 11.112 mm. */
export const BEARING = { d: 35, D: 72, B: 17, balls: 9, ballD: 11.112 };

/** Pedestals (cast iron): housing ø96 round the bearing, width 36 along the shaft, base 150 × 14, axis 75 high. */
export const PEDESTAL = { R: 48, width: 36, baseW: 150, baseT: 14, axisH: 75 };

/** Spacer sleeve between the gear and bearing B, and the retaining ring DIN 471 – 35 × 1.5 behind bearing B. */
export const SLEEVE = { d: DIA.seat + 0.2, D: 48, length: Z.step4 - Z.gear1 };
export const CIRCLIP = { d: DIA.groove, D: 39.5, t: 1.5 };

/** Parallel keys (ISO/R 773): the coupling end ø30 → 8 × 7 × 32, the gear seat ø40 → 12 × 8 × 24, both form B. */
export const COUPLING_KEY = { ...parallelKeyFor(DIA.coupling), L: Z.couplingKey1 - Z.couplingKey0 };
export const GEAR_KEY = { ...parallelKeyFor(DIA.seat), L: Z.gearKey1 - Z.gearKey0 };
export const COUPLING_KEY_P = keyBearingPressure(TORQUE, DIA.coupling, COUPLING_KEY.h, COUPLING_KEY.t1, COUPLING_KEY.L);
export const GEAR_KEY_P = keyBearingPressure(TORQUE, DIA.seat, GEAR_KEY.h, GEAR_KEY.t1, GEAR_KEY.L);

/** Steel C45 quenched and tempered: E, allowed equivalent stress for preliminary sizing (notches and fatigue included roughly). */
export const E_STEEL = 210000;
export const SIGMA_ADM = 60;

/** Stresses at the gear seat (ø40) and at the coupling end (ø30, torsion only). */
export const SIGMA_B = shaftBendingStress(BEAM.Mmax, DIA.seat);
export const TAU_SEAT = shaftTorsionStress(TORQUE, DIA.seat);
export const SIGMA_V = vonMisesBendingTorsion(SIGMA_B, TAU_SEAT);
export const TAU_COUPLING = shaftTorsionStress(TORQUE, DIA.coupling);
/** The smallest diameter the bending and the torque together need at the gear. */
export const D_MIN = minShaftDiameterBendingTorsion(BEAM.Mmax, TORQUE, SIGMA_ADM);
export const SAFETY = SIGMA_ADM / SIGMA_V;

/** Deflection under the gear (shaft taken as a uniform ø40) and the allowed 0.01·m for a good mesh. */
export const DEFLECTION = pointLoadDeflection(F, A, SPAN, E_STEEL, DIA.seat);
export const DEFLECTION_ADM = 0.01 * GEAR.m;

/** First critical speed from the deflection the gear's own weight causes (steel, ρ = 7.85 kg/dm³). */
export const GEAR_MASS = (7.85e-6 * Math.PI * ((GEAR_D ** 2 - DIA.seat ** 2) / 4) * GEAR.b);
export const N_CRIT = criticalSpeed(pointLoadDeflection(GEAR_MASS * 9.81, A, SPAN, E_STEEL, DIA.seat));

// ── The configurable shaft (parameter lab and the analysis tools of the Model tab) ──────────────────────────

/** Choices of the lab: the drive speed, the diameter of the gear seat and where the gear sits between the bearings. */
export const RPMS = [360, 720, 960, 1440];
export const SEAT_DIAMETERS = [35, 40, 45, 50];
export const GEAR_POSITIONS = [30, 40, 60, 80];

export interface ShaftConfig {
  /** kW */
  power: number;
  /** min⁻¹ */
  rpm: number;
  /** Diameter of the gear seat, mm. */
  d: number;
  /** Gear middle from the middle of bearing A, mm. */
  a: number;
}

export const DEFAULT_CONFIG: ShaftConfig = { power: POWER_KW, rpm: RPM, d: DIA.seat, a: A };

/** Torsion-only coupling end ø30: allowed shear for preliminary sizing (the keyway notch included roughly). */
export const TAU_ADM_END = 25;
/** Allowed pressure of a key in a steel hub, MPa. */
export const P_ALLOW_KEY = 100;
/** Slope a deep-groove ball bearing takes without harm, rad (about 0.001…0.003; the safe end). */
export const SLOPE_ADM = 0.001;
/** Root diameter of the gear and the smallest rim under the keyway a gear needs (2.5·m). */
export const GEAR_ROOT_D = GEAR.m * (GEAR.z - 2.5);
export const RIM_MIN = 2.5 * GEAR.m;

/** Where the steps and parts of a configured shaft are along the axis (mm from the middle of bearing A). */
export interface ShaftGeometry {
  d: number;
  collar: number;
  gear0: number;
  gear1: number;
  gearKey0: number;
  gearKey1: number;
  gearKey: ParallelKeySize & { L: number };
  sleeve: { d: number; D: number; length: number };
}

export function geometryOf(cfg: ShaftConfig): ShaftGeometry {
  const gear0 = cfg.a - GEAR.b / 2;
  const gear1 = cfg.a + GEAR.b / 2;
  return {
    d: cfg.d,
    // The collar runs from bearing A to the gear; a step of at least 2 mm over the seat.
    collar: Math.max(DIA.collar, cfg.d + 4),
    gear0,
    gear1,
    gearKey0: cfg.a - GEAR_KEY.L / 2,
    gearKey1: cfg.a + GEAR_KEY.L / 2,
    gearKey: { ...parallelKeyFor(cfg.d), L: GEAR_KEY.L },
    sleeve: { d: cfg.d + 0.2, D: cfg.d + 8, length: Z.step4 - gear1 },
  };
}

/** Everything the lab and the tools show for one configuration. */
export function analyse(cfg: ShaftConfig) {
  const g = geometryOf(cfg);
  const T = torqueFromPower(cfg.power, cfg.rpm);
  const tooth = toothForces(T, GEAR_D, GEAR.alphaDeg);
  const F = Math.hypot(tooth.Ft, tooth.Fr);
  const beam = simplySupportedPointLoad(F, cfg.a, SPAN);
  const sigmaB = shaftBendingStress(beam.Mmax, cfg.d);
  const tau = shaftTorsionStress(T, cfg.d);
  const sigmaV = vonMisesBendingTorsion(sigmaB, tau);
  const y = pointLoadDeflection(F, cfg.a, SPAN, E_STEEL, cfg.d);
  const slopes = pointLoadSlopes(F, cfg.a, SPAN, E_STEEL, cfg.d);
  const gearMass = 7.85e-6 * Math.PI * ((GEAR_D ** 2 - cfg.d ** 2) / 4) * GEAR.b;
  return {
    cfg,
    g,
    T,
    Ft: tooth.Ft,
    Fr: tooth.Fr,
    F,
    RA: beam.RA,
    RB: beam.RB,
    Mmax: beam.Mmax,
    sigmaB,
    tau,
    sigmaV,
    safety: SIGMA_ADM / sigmaV,
    dMin: minShaftDiameterBendingTorsion(beam.Mmax, T, SIGMA_ADM),
    y,
    yAllow: DEFLECTION_ADM,
    slopes,
    tauEnd: shaftTorsionStress(T, DIA.coupling),
    couplingKeyP: keyBearingPressure(T, DIA.coupling, COUPLING_KEY.h, COUPLING_KEY.t1, COUPLING_KEY.L),
    gearKeyP: keyBearingPressure(T, cfg.d, g.gearKey.h, g.gearKey.t1, g.gearKey.L),
    /** The gear rim left under the keyway of its bore. */
    rim: GEAR_ROOT_D / 2 - (cfg.d / 2 + g.gearKey.t2),
    nCrit: criticalSpeed(pointLoadDeflection(gearMass * 9.81, cfg.a, SPAN, E_STEEL, cfg.d)),
  };
}

export type ShaftJoint = ReturnType<typeof analyse>;
