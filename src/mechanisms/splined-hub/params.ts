/**
 * Every dimension and number of the splined joint in one place (mm, µm, N, N·m, MPa).
 *
 * A sliding gear of a two-shaft gearbox: the gear m 3, z 40 slides on a straight-sided spline 8 × 42 × 48 of the
 * medium series (ISO 14, centred on the minor diameter d) and passes 420 N·m (11 kW at 250 min⁻¹) to a gear z 50
 * on the second shaft. A fork in the groove of the gear's collar shifts it along the spline: in mesh near the wall,
 * or 40 mm out to neutral. Both shafts turn in ball bearings 6208 in the cast wall of the gearbox; the fork slides
 * on a rail held in the wall, and a ball detent in the fork holds the two positions.
 *
 * Body frames: local +Z is the shaft axis, which is the world X axis (the gears on +X of the wall); local +X is
 * world −Z, so the second shaft is at local x = +A from the first. z = 0 is the inner face of the wall.
 * Published data: the ISO 14 sizes and tolerances, the ISO 286 limits, the bearing 6208 (ISO 15), the minimum
 * strengths of EN 10083 and EN 10084. Estimated: the chamfer of the spline teeth, the share of teeth that bear,
 * the allowable flank pressures (textbook ranges), the friction on the flanks.
 */
import {
  keyBearingPressure,
  parallelKeyFor,
  splineBearingPressure,
  splineShearStress,
  splineShiftForce,
  straightSplineFor,
  torqueFromPower,
} from '../../core/engineering';

/** The spline: ISO 14, medium series, N 8, d 42, D 48, B 8. */
export const SPLINE = straightSplineFor(42, 'medium');
/** Chamfer of the teeth at the major diameter (estimated) and the share of teeth that really bear. */
export const CHAMFER = 0.4;
export const SHARE = 0.75;
/** Mean diameter and bearing height of a flank. */
export const DM = (SPLINE.D + SPLINE.d) / 2;
export const H_BEAR = (SPLINE.D - SPLINE.d) / 2 - 2 * CHAMFER;

/** The drive: 11 kW at 250 min⁻¹ on the first shaft. */
export const POWER_KW = 11;
export const RPM = 250;

/** The sliding gear (m 3, z 40, b 24) on a hub 54 long with a collar ø72 and a fork groove 10 wide, ø60 at the bottom. */
export const GEAR1 = { m: 3, z: 40, b: 24, alphaDeg: 20, d: 120, da: 126, df: 112.5 };
export const HUB_L = 54;
export const COLLAR = { D: 72, grooveW: 10, grooveD: 60 };
/** In the hub's own frame (z = 0 its middle): the teeth from −27 to −3, the collar on, the groove centred at +12. */
export const HUB_Z = { start: -HUB_L / 2, teethEnd: -HUB_L / 2 + GEAR1.b, groove: 12, end: HUB_L / 2 };
/** The mating gear z 50 on the second shaft, at the centre distance a = m·(z1 + z2)/2. */
export const GEAR2 = { m: 3, z: 50, b: 24, alphaDeg: 20, d: 150, da: 156, df: 142.5, boreD: 40, hubD: 64 };
export const A = (GEAR1.m * (GEAR1.z + GEAR2.z)) / 2;

/** Positions along the first shaft (local z = world x). */
export const Z = {
  driveEnd: -60,
  wallOut: -20,
  wall: 0,
  bearing: -10,
  shoulder0: -1,
  splineStart: 10,
  splineEnd: 122,
  washer: 5,
  /** The middle of the hub: in mesh and in neutral. */
  engaged: 41,
  neutral: 81,
};
export const TRAVEL = Z.neutral - Z.engaged;
export const SHOULDER_D = 50;
/** The second shaft: shoulder ø48 to z 14, the gear seat ø40 on to 44, a retaining ring at 39. */
export const Z2 = { driveEnd: -50, shoulder1: 14, end: 44, ring: 39 };
export const SHOULDER2_D = 48;

/** Ball bearing 6208 (ISO 15) in both bores: d × D × B, 9 balls of 11.9 mm. */
export const BEARING = { d: 40, D: 80, B: 18, balls: 9, ballD: 11.9 };
/** The cast wall: 20 thick, bosses ø104 round the bores, from world z +70 to −(A + 75), y −105 … +110. */
export const WALL = { t: 20, boss: 104, bossT: 26, zMax: 70, zMin: -(A + 75), yMin: -105, yMax: 110, footW: 60, footT: 14 };
/** The fork rail ø16 above the first shaft, from the wall to x 140, with two detent notches. */
export const RAIL = { d: 16, y: 82, x1: 140, notch: 2 };
/** The fork: a boss ø30 × 26 on the rail, an arm and a yoke 9 thick in the groove, ø60.8 … ø88. */
export const FORK = { bossD: 30, bossL: 26, yokeT: 9, yokeR0: 30.4, yokeR1: 44, armW: 20 };
/** The end washer ø56 × 5 and its screw M10, so that the gear cannot be shifted off the shaft. */
export const WASHER = { D: 56, t: 5, screw: 10 };

/** The shaft 41Cr4+QT: minimum strengths for 40 < d ≤ 100 (EN 10083-3). The gear 16MnCr5 case-hardened: its core (estimated). */
export const SHAFT_STEEL = { name: '41Cr4+QT', Re: 560, Rm: 800 };
export const GEAR_STEEL = { name: '16MnCr5', Re: 590, Rm: 880 };

/** ISO 286 limits of the ISO 14 sliding fit, µm: the hub treated after broaching (B in H11), the shaft d10/a11/f7. */
export const TOL = {
  d: { hole: { name: 'H7', lower: 0, upper: 25 }, shaft: { name: 'f7', lower: -50, upper: -25 } },
  D: { hole: { name: 'H10', lower: 0, upper: 100 }, shaft: { name: 'a11', lower: -480, upper: -320 } },
  B: { hole: { name: 'H11', lower: 0, upper: 90 }, shaft: { name: 'd10', lower: -98, upper: -40 } },
} as const;
/** Clearances of the fit (µm): smallest and largest, hole minus shaft. */
const clearance = (k: keyof typeof TOL) => ({ min: TOL[k].hole.lower - TOL[k].shaft.upper, max: TOL[k].hole.upper - TOL[k].shaft.lower });

/**
 * Allowable flank pressure of straight-sided splines with hardened flanks and medium conditions, MPa (textbook
 * ranges, estimated): a fixed hub 100 … 140, a hub shifted at a standstill 30 … 60, shifted under load 5 … 15.
 * The model takes a value in each range.
 */
export type SplineMode = 'fixed' | 'idle' | 'load';
export const P_ALLOW: Record<SplineMode, { p: number; range: [number, number] }> = {
  fixed: { p: 100, range: [100, 140] },
  idle: { p: 40, range: [30, 60] },
  load: { p: 10, range: [5, 15] },
};
/** Friction on oiled, hardened flanks (estimated). */
export const MU_FLANK = 0.12;

/** Form factor of the gear teeth for a static check of the root, σF = Ft·YF / (b·m) (estimated for z 40). */
export const Y_FORM = 2.3;

/**
 * One configuration of the joint: the drive, the length of the hub, how the gear is shifted, the ISO 14 series of
 * the spline (the light one is 46 over the teeth instead of 48), the friction of the flanks and the shocks of the
 * driven machine (KA multiplies the torque the joint carries).
 */
export interface SplineConfig {
  power: number;
  rpm: number;
  hubL: number;
  mode: SplineMode;
  series: 'light' | 'medium';
  mu: number;
  KA: number;
}

export const DEFAULT_CONFIG: SplineConfig = { power: POWER_KW, rpm: RPM, hubL: HUB_L, mode: 'idle', series: 'medium', mu: MU_FLANK, KA: 1 };

/** Everything the model needs for one configuration. */
export function analyse(cfg: SplineConfig) {
  const spline = straightSplineFor(SPLINE.d, cfg.series);
  const { N, d, D, B } = spline;
  const dm = (D + d) / 2;
  const T = torqueFromPower(cfg.power, cfg.rpm);
  /** The torque the joint must carry: the nominal one times the service factor. */
  const Tpeak = cfg.KA * T;
  const p = splineBearingPressure(Tpeak, d, D, cfg.hubL, N, CHAMFER, SHARE);
  const allow = P_ALLOW[cfg.mode];
  const S = allow.p / p;
  const key = parallelKeyFor(d);
  const playB = clearance('B');
  return {
    cfg,
    spline,
    dm,
    /** Bearing height of a flank: (D − d)/2 less the two chamfers. */
    h: (D - d) / 2 - 2 * CHAMFER,
    T,
    Tpeak,
    /** Force on all the flanks together at the mean diameter, F = 2·T / dm (N), and on one bearing flank. */
    Fm: (2000 * Tpeak) / dm,
    Fflank: (2000 * Tpeak) / dm / (N * SHARE),
    p,
    pAllow: allow.p,
    pRange: allow.range,
    S,
    holds: S >= 1,
    /** Hub length the torque needs at the allowable pressure, and the torque the joint can take. */
    Lneeded: (cfg.hubL * p) / allow.p,
    /** The torque (as carried, with the shocks) at which the flanks reach the allowable pressure. */
    Tallow: (Tpeak * allow.p) / p,
    /** Shear at the root of the teeth – tiny next to the pressure. */
    tau: splineShearStress(Tpeak, d, D, B, cfg.hubL, N, SHARE),
    /** Torsion of the shaft at the minor diameter, τ = 16·T / (π·d³). */
    tauShaft: (16 * Tpeak * 1000) / (Math.PI * d ** 3),
    /** Force to shift the gear while it carries the torque. */
    shiftForce: splineShiftForce(Tpeak, d, D, cfg.mu),
    /** One parallel key of the same shaft and hub length, for comparison. */
    key,
    keyP: keyBearingPressure(Tpeak, d, key.h, key.t1, cfg.hubL - key.b),
    /** The gear mesh: tooth force at the pitch circle, its radial part, the output. */
    Ftooth: (2000 * T) / GEAR1.d,
    Fradial: ((2000 * T) / GEAR1.d) * Math.tan((GEAR1.alphaDeg * Math.PI) / 180),
    /** Root stress of the loaded tooth of the sliding gear with the shocks, static: σF = KA·Ft·YF / (b·m), MPa. */
    rootStress: (((2000 * Tpeak) / GEAR1.d) * Y_FORM) / (GEAR1.b * GEAR1.m),
    n2: (cfg.rpm * GEAR1.z) / GEAR2.z,
    T2: (T * GEAR2.z) / GEAR1.z,
    clearance: { d: clearance('d'), D: clearance('D'), B: playB },
    /** Turning play of the hub from the width clearance (rad) and what it adds to the backlash at the pitch circle (mm). */
    play: { min: playB.min / 1000 / (dm / 2), max: playB.max / 1000 / (dm / 2) },
    backlashAdd: { min: ((playB.min / 1000) * GEAR1.d) / dm, max: ((playB.max / 1000) * GEAR1.d) / dm },
  };
}

export type SplineJoint = ReturnType<typeof analyse>;

/** The joint of the model: shifted at a standstill. */
export const J0 = analyse(DEFAULT_CONFIG);
