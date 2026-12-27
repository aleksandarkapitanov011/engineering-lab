/**
 * Every dimension and number of the bearing arrangement in one place (mm, N, N·m, MPa, h).
 *
 * A C45 shaft turns in a cast housing on two bearings 100 mm apart: a deep groove ball bearing 6208 at A (the
 * locating bearing, held in the housing on both sides) and a cylindrical roller bearing NU 208 at B (the floating
 * bearing: its inner ring slides under the rollers). A helical pinion m 3, z 22, β 15° sits on an overhang 60 mm
 * beyond bearing B; a motor of 11 kW at 960 min⁻¹ drives the left end through a coupling. The pinion's tooth forces
 * load the bearings radially, its axial force goes to bearing A only. Body frame of the shaft: local +Z is the
 * shaft axis, which is the world X axis; z = 0 is the middle of bearing A. The numbers of the lesson, the drawings
 * and the readouts are all computed from here.
 */
import {
  bearingL10h,
  deepGrooveLoad,
  deepGrooveStaticLoad,
  keyBearingPressure,
  overhangDeflection,
  overhungPointLoad,
  parallelKeyFor,
  pitchDiameter,
  shaftBendingStress,
  shaftTorsionStress,
  staticSafety,
  thermalElongation,
  toothForces,
  torqueFromPower,
  vonMisesBendingTorsion,
} from '../../core/engineering';

/** The drive: an 11 kW motor at 960 min⁻¹. */
export const POWER_KW = 11;
export const RPM = 960;

/** Helical pinion: normal module 3, 22 teeth, helix 15°, face width 30, steel, on the ø35 end. */
export const PINION = { mn: 3, z: 22, beta: 15, b: 30, alphaDeg: 20 };
export const PINION_D = pitchDiameter(PINION.mn, PINION.z, PINION.beta);

/** Span between the bearings and the overhang of the pinion beyond bearing B. */
export const SPAN = 100;
export const OVERHANG = 60;

/**
 * The two bearings (ISO 15 sizes; load ratings of the common catalogue design). The ball and roller sets are
 * close to the real ones and serve the 3D model and the drawings.
 */
export const BEARING_A = {
  designation: '6208',
  d: 40,
  D: 80,
  B: 18,
  C: 32500,
  C0: 19000,
  kind: 'ball' as const,
  balls: { count: 9, diameter: 12.7, pitchDiameter: 60 },
};
export const BEARING_B = {
  designation: 'NU 208',
  d: 40,
  D: 80,
  B: 18,
  C: 62000,
  C0: 53000,
  kind: 'roller' as const,
  rollers: { count: 14, diameter: 11, length: 12, pitchDiameter: 61 },
  /** How far the inner ring may slide under the rollers either way, mm (catalogue: about 1.5 for NU 208). */
  axialPlay: 1.5,
};

/** Diameters of the steps. */
export const DIA = { coupling: 30, seal: 35, seat: 40, groove: 37.5, collar: 48, end: 35 };

/** Positions along the shaft axis (local z of the shaft body = world x); 0 = middle of bearing A. */
export const Z = {
  shaftStart: -80,
  couplingKey0: -76,
  couplingKey1: -44,
  step1: -40,
  step2: -14,
  groove0: -10.85,
  groove1: -9,
  bearingA: 0,
  collar0: 9,
  collar1: 91,
  bearingB: SPAN,
  step5: 109,
  sleeve1: 145,
  pinion0: 145,
  pinion: SPAN + OVERHANG,
  pinion1: 175,
  pinionKey0: 147.5,
  pinionKey1: 172.5,
  shaftEnd: 174.5,
};

/** Overhangs the parameter lab offers, mm: the pinion as close to cover B as it goes, the model's, and further out. */
export const OVERHANGS = [40, 60, 80, 100];

/** Positions along the shaft for an overhang c: the sleeve grows, and the pinion, its key and the shaft end move out. */
export function zFor(c: number): typeof Z {
  const dz = c - OVERHANG;
  return {
    ...Z,
    sleeve1: Z.sleeve1 + dz,
    pinion0: Z.pinion0 + dz,
    pinion: Z.pinion + dz,
    pinion1: Z.pinion1 + dz,
    pinionKey0: Z.pinionKey0 + dz,
    pinionKey1: Z.pinionKey1 + dz,
    shaftEnd: Z.shaftEnd + dz,
  };
}

/**
 * The housing (grey cast iron): a tube ø112 from the face of cover A to that of cover B with the bearing bores ø80
 * H7, a relief ø70 between them, and a foot with the base 90 below the axis.
 */
export const HOUSING = { R: 56, z0: -13, z1: 113, bore: BEARING_A.D, relief: 70, axisH: 90, baseT: 14, baseW: 150, footW: 64 };
/** End covers: flange 10 thick, a spigot 4 long into the bore that holds the outer ring, 4 bolts M8 on ø96. */
export const COVER = { t: 10, spigot: 4, spigotRi: 30, boltPcd: 96, bolts: 4 };
/** Radial shaft seals: 35 × 52 × 8 on the coupling side, 45 × 62 × 8 on the sleeve at the pinion side. */
export const SEAL_A = { d: 35, D: 52, length: 8 };
export const SEAL_B = { d: 45, D: 62, length: 8 };
/** Spacer sleeve between bearing B and the pinion (the seal of cover B runs on it). */
export const SLEEVE = { d: DIA.end + 0.2, D: SEAL_B.d, length: Z.sleeve1 - Z.step5 };
/** Retaining ring DIN 471 – 40 × 1.75 in front of bearing A, and the end plate ø50 × 6 with a screw M10 that clamps the pinion. */
export const CIRCLIP = { d: DIA.groove, D: 44.6, t: 1.75 };
export const END_PLATE = { D: 50, t: 6, screw: 10 };

/** Parallel keys (ISO/R 773, form B): the coupling end ø30 → 8 × 7 × 32, the pinion seat ø35 → 10 × 8 × 25. */
export const COUPLING_KEY = { ...parallelKeyFor(DIA.coupling), L: Z.couplingKey1 - Z.couplingKey0 };
export const PINION_KEY = { ...parallelKeyFor(DIA.end), L: Z.pinionKey1 - Z.pinionKey0 };

/** Steel shaft: E for the deflection. */
export const E_STEEL = 210000;
/** A life a gearbox bearing should reach, h (general machine building: 20 000…30 000). */
export const LIFE_TARGET = 20000;
/** Smallest static safety for normal running (ISO 76 guidance: s0 ≥ 1 for quiet running, here with a margin). */
export const S0_MIN = 2;
/** Slope a cylindrical roller bearing takes without edge loading, rad (about 3–4 arcmin); a ball bearing takes about 10 arcmin. */
export const SLOPE_ADM_ROLLER = 0.001;
export const SLOPE_ADM_BALL = 0.003;
/** Thermal expansion of steel, 1/K, and how much warmer the shaft runs than the housing, K. */
export const ALPHA_STEEL = 11.5e-6;
export const DELTA_T = 30;
/** Allowed equivalent stress of the C45 shaft for a preliminary sizing, MPa; torsion of the ø30 coupling end with its keyway; key pressure on steel hubs. */
export const SIGMA_ADM = 60;
export const TAU_ADM_END = 25;
export const P_ALLOW_KEY = 100;
/** Motor speeds the lab offers, min⁻¹. */
export const RPMS = [480, 720, 960, 1440];

// ── The configurable arrangement (parameter lab and the analysis tools of the Model tab) ───────────────────

export type BearingBKind = 'roller' | 'ball';

export interface UnitConfig {
  /** kW */
  power: number;
  /** min⁻¹ */
  rpm: number;
  /** Overhang of the pinion beyond bearing B, mm. */
  c: number;
  /** Bearing B: the cylindrical roller bearing NU 208 of the model, or a second deep groove ball bearing 6208. */
  bearingB: BearingBKind;
}

export const DEFAULT_CONFIG: UnitConfig = { power: POWER_KW, rpm: RPM, c: OVERHANG, bearingB: 'roller' };

/** Everything the lab and the tools show for one configuration. */
export function analyse(cfg: UnitConfig) {
  const T = torqueFromPower(cfg.power, cfg.rpm);
  const tooth = toothForces(T, PINION_D, PINION.alphaDeg, PINION.beta);
  const r = PINION_D / 2;
  const L = SPAN;
  const c = cfg.c;
  // The mating gear is below the pinion and the axial force points towards bearing A. Tangential plane: Ft alone.
  // Radial plane: Fr pushes the pinion up, and Fa at the pitch radius adds the couple −Fa·r.
  const tPlane = overhungPointLoad(tooth.Ft, c, L);
  const Ma = tooth.Fa * r;
  const RBr = (tooth.Fr * (L + c) - Ma) / L;
  const RAr = RBr - tooth.Fr;
  const RA = Math.hypot(tPlane.RA, RAr);
  const RB = Math.hypot(tPlane.RB, RBr);
  const Fa = tooth.Fa;
  // Bearing A, the locating ball bearing: radial and the whole axial force.
  const a = deepGrooveLoad(RA, Fa, BEARING_A.C0);
  const LA = bearingL10h(BEARING_A.C, a.P, 'ball', cfg.rpm);
  const s0A = staticSafety(BEARING_A.C0, deepGrooveStaticLoad(RA, Fa));
  // Bearing B, floating: radial only. Either the roller bearing of the model or a second ball bearing.
  const bSpec = cfg.bearingB === 'roller' ? BEARING_B : BEARING_A;
  const LB = bearingL10h(bSpec.C, RB, bSpec.kind, cfg.rpm);
  const s0B = staticSafety(bSpec.C0, RB);
  // The largest bending moment is over bearing B: Ft·c in one plane, Fr·c − Fa·r in the other.
  const MB = Math.hypot(tPlane.Mmax, (tooth.Fr * c - Ma) / 1000);
  const sigmaB = shaftBendingStress(MB, DIA.seat);
  const tau = shaftTorsionStress(T, DIA.seat);
  // The elastic line of the overhang, the shaft taken as a uniform ø40.
  const F = Math.hypot(tooth.Ft, tooth.Fr);
  const line = overhangDeflection(F, c, L, E_STEEL, DIA.seat);
  return {
    cfg,
    T,
    Ft: tooth.Ft,
    Fr: tooth.Fr,
    Fa,
    F,
    RA,
    RB,
    /** Reactions in the tangential (t) and radial (r) plane. */
    RAt: tPlane.RA,
    RBt: tPlane.RB,
    RAr,
    RBr,
    A: { ...a, Fr: RA, Fa, L10h: LA, s0: s0A },
    B: { spec: bSpec, P: RB, Fr: RB, L10h: LB, s0: s0B },
    MB,
    sigmaB,
    tau,
    sigmaV: vonMisesBendingTorsion(sigmaB, tau),
    y: line.y,
    slopeA: line.slopeA,
    slopeB: line.slopeB,
    slopeAllowB: cfg.bearingB === 'roller' ? SLOPE_ADM_ROLLER : SLOPE_ADM_BALL,
    safety: SIGMA_ADM / vonMisesBendingTorsion(sigmaB, tau),
    tauEnd: shaftTorsionStress(T, DIA.coupling),
    couplingKeyP: keyBearingPressure(T, DIA.coupling, COUPLING_KEY.h, COUPLING_KEY.t1, COUPLING_KEY.L),
    pinionKeyP: keyBearingPressure(T, DIA.end, PINION_KEY.h, PINION_KEY.t1, PINION_KEY.L),
    /** How much the shaft grows against the housing between the bearings when it runs ΔT warmer. */
    growth: thermalElongation(ALPHA_STEEL, SPAN, DELTA_T),
  };
}

export type UnitJoint = ReturnType<typeof analyse>;

/** The model's own numbers. */
export const J0 = analyse(DEFAULT_CONFIG);
export const TORQUE = J0.T;
