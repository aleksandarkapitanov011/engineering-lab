/**
 * Every dimension and number of the plain bearing in one place (mm, µm, N, MPa, °C, W, min⁻¹).
 *
 * A plummer block with an oil ring, the bearing next to the pulley of a large fan: a shaft ø80 turns at 1000 min⁻¹
 * in two half shells lined with tin-based white metal, 60 wide, under a steady load of 10 kN downwards. A loose
 * brass ring hangs on the shaft through a window in the top shell, dips into the oil in the housing and carries oil
 * up onto the shaft as it turns. The cast-iron housing is split at the shaft centre: the base with its foot and the
 * oil sump, the cap held down by two bolts M16. No pump, no cooler – the heat of the friction leaves through the
 * outside of the housing to the air round it.
 *
 * World frame: the shaft axis is world X, y is up, the middle of the bearing at x = 0 and the shaft centre at the
 * origin. Body frames: local +Z is the shaft axis (world X), local +Y world Y.
 * Published data: the ISO 286 limits of g6, the ISO VG grades (viscosity at 40 °C), the method of DIN 31652 /
 * ISO 7902 (the film is solved here from the Reynolds equation and checked against the Raimondi–Boyd tables), the
 * housing area A = π·H·(B_H + H/2) of DIN 31652-1. Estimated: the bore of the shells (chosen for the clearance
 * rule ψ ≈ 0.8·∜v ‰), the viscosity at 100 °C (a VI of about 100), the heat-transfer coefficient of the housing,
 * the limits h_lim, p_lim and T_lim (textbook values after ISO 7902-3), the slip of the oil ring.
 */
import {
  bearingAt,
  heatBalance,
  housingArea,
  oilViscosity,
  preloadFromYield,
  propertyClass,
  sommerfeld,
  stressArea,
  threadDiameters,
  tighteningTorqueVdi,
  transitionSpeed,
  type BearingPoint,
} from '../../core/engineering';

/** The journal and the shells: nominal ø80, the shells 60 wide (B / D = 0.75). */
export const D = 80;
export const B = 60;
/** The shaft ø80 g6 (ISO 286: −10 … −29 µm) and the bore of the shells, bored after they are fitted: +70 … +90 µm. */
export const SHAFT_TOL = { name: 'g6', es: -10, ei: -29 };
export const BORE_TOL = { es: 90, ei: 70 };
/** Diametral clearance, µm, and the relative clearance ψ = (D_bore − d_shaft) / D. */
export const CLEARANCE = { min: BORE_TOL.ei - SHAFT_TOL.es, max: BORE_TOL.es - SHAFT_TOL.ei };
export const PSI = { min: CLEARANCE.min / 1000 / D, max: CLEARANCE.max / 1000 / D, mean: (CLEARANCE.min + CLEARANCE.max) / 2000 / D };

/** The duty: 10 kN steady, downwards (the belt pull and the weight of the fan rotor), at 1000 min⁻¹. */
export const LOAD = 10000;
export const RPM = 1000;
/** The oil, ISO VG 68 (mineral), in the sump of the base (OIL_LITRES in parts.ts); the air round the housing at 30 °C. */
export const OIL = { vg: 68 };
export const AMBIENT = 30;

/** The housing: 280 high from the underside of the foot, 120 long along the shaft (DIN 31652-1 area). */
export const HOUSING = {
  height: 280,
  length: 120,
  /** The split plane is the shaft centre (y 0); the foot underside y −150, the top of the cap y +130. */
  footY: -150,
  topY: 130,
  /** Outside of the body across the shaft (world z) and along it (world x). */
  halfWidth: 95,
  halfLength: 60,
  wall: 12,
  /** The foot: 400 across, 110 along the shaft, 25 thick, two slots for M20 at ±165. */
  foot: { half: 200, halfLength: 55, t: 25, slot: 165 },
  /** The flanges at the split with the two cap bolts M16 at z ±120. */
  flange: { half: 140, halfLength: 42, t: 20, bolt: 120, boltD: 16 },
  /** The oil level and the bottom of the sump. */
  oilY: -88,
  sumpY: -113,
};
/**
 * The cap bolts M16 × 70, 8.8: preloaded to 70 % of the yield by the tension alone, μ 0.12 in the thread and under the
 * head (VDI 2230; the friction values estimated, oiled). The torque is rounded down to 5 N·m.
 */
const M16 = { d: 16, pitch: 2, grade: '8.8', mu: 0.12, DKm: (24 + 17.5) / 2 };
const M16_AS = stressArea(M16.d, M16.pitch);
const M16_PRELOAD = preloadFromYield(propertyClass(M16.grade).Re, M16_AS, 0.7);
export const CAP_BOLT = {
  ...M16,
  As: M16_AS,
  preload: M16_PRELOAD,
  torque: Math.floor(tighteningTorqueVdi(M16_PRELOAD, M16.pitch, threadDiameters(M16.d, M16.pitch).d2, M16.mu, M16.mu, M16.DKm) / 5) * 5,
};

/** Heat-giving area, m², and the heat-transfer coefficient of the housing in still air with the shaft turning (estimated). */
export const AREA = housingArea(HOUSING.height, HOUSING.length);
export const ALPHA = 15;

/** The shells: steel back ø100 outside, white metal lining 1.5 thick, flanged at both ends (ø116 × 5). */
export const SHELL = { outerD: 100, lining: 1.5, flangeD: 116, flangeT: 5, window: 14, windowDeg: 70 };
/** The webs of the housing that hold the shells, on either side of the chamber of the ring: |x| 8 … 30. */
export const WEB = { inner: 8, outer: B / 2 };
/** The end walls with the seals: |x| 48 … 60, seal bore ø84. */
export const END = { inner: 48, outer: 60, sealD: 84 };

/** The oil ring: brass, ø130 inside, 8 × 10 in section; hangs on the top of the shaft, its centre 25 below it. */
export const RING = { innerD: 130, section: 8, width: 10 };
export const RING_DROP = RING.innerD / 2 - D / 2;
/**
 * The angle from the top of the shaft, degrees, at which the bore of the ring passes the back of the shells (r 50):
 * the window of the upper shell must reach past it on both sides, or the ring would rub on the steel.
 */
export function ringClearAngle(rShell = SHELL.outerD / 2): number {
  const ri = RING.innerD / 2;
  const c = (rShell * rShell - ri * ri - RING_DROP * RING_DROP) / (2 * RING_DROP * ri);
  const t = Math.acos(c);
  return (Math.atan2(ri * Math.sin(t), -RING_DROP - ri * Math.cos(t)) * 180) / Math.PI;
}
/** The ring slips on the oil: it turns at about half the speed of rolling on the shaft (estimated). */
export const RING_SLIP = 0.5;
export const RING_RATIO = ((D / RING.innerD) * RING_SLIP);

/** The shaft: ø80 through the housing (|x| ≤ 62), ø70 beyond, 400 long. */
export const SHAFT = { d1: 70, halfLength: 200, journalHalf: 62 };

/** Limits for the white metal SnSb8Cu4 with mineral oil (estimated after ISO 7902-3). */
export const LIMITS = { hLim: 7, pLim: 5, TLim: 80 };
/**
 * Below this film the peaks of the ground journal (Rz 2) and of the bored white metal meet all along the loaded
 * line: the lining is smeared and welds to the shaft – the bearing seizes (estimated, µm).
 */
export const SEIZE_H = 3;
/** Below this eccentricity ratio a plain circular bearing runs unsteadily – the journal whirls at half its speed (textbook value). */
export const WHIRL_EPS = 0.4;

/** Materials. */
export const SHAFT_STEEL = { name: 'C45+QT', Re: 490, Rm: 700 };
export const LINING = { name: 'SnSb8Cu4 (ISO 4381)', hardness: 'HB 25…30' };
/** Compressive yield of the white metal, MPa: it softens as it warms (estimated, about 45 MPa at 20 °C, 25 at 100 °C). */
export const liningYield = (T: number): number => Math.max(5, 45 - 0.25 * (T - 20));

/** The design rule for the relative clearance, ψ ≈ 0.8·∜v ‰ (v in m/s; an empirical guide value). */
export const psiGuide = (v: number): number => 0.8e-3 * v ** 0.25;

export interface BearingConfig {
  load: number;
  rpm: number;
  vg: number;
  psi: number;
  width: number;
  ambient: number;
  /** Heat-transfer coefficient of the housing, W/(m²·K). */
  alpha: number;
}

export const DEFAULT_CONFIG: BearingConfig = { load: LOAD, rpm: RPM, vg: OIL.vg, psi: PSI.mean, width: B, ambient: AMBIENT, alpha: ALPHA };

export interface PlainBearing {
  cfg: BearingConfig;
  /** Mean pressure p̄ = F / (B·D), MPa; sliding speed, m/s. */
  pMean: number;
  v: number;
  /** The working point where the friction heat leaves through the housing. */
  point: BearingPoint;
  /** Radial clearance, µm. */
  c: number;
  /** Peak film pressure, MPa. */
  pMax: number;
  /** The speed below which the film is thinner than h_lim (at the working temperature), min⁻¹. */
  nTransition: number;
  /** Safety of the film thickness h0 / h_lim and the margins to p_lim and T_lim. */
  Sh: number;
  Sp: number;
  /** Friction torque, N·m, and the heat the housing gives off per kelvin, W/K. */
  Tf: number;
  heatPerK: number;
  /** The guide value of ψ for this speed. */
  psiGuide: number;
  /** Viscosity at 40 °C and at the working temperature, Pa·s. */
  eta40: number;
  /** The same bearing with the oil cold (at the air temperature): what the shaft starts against. */
  cold: BearingPoint;
}

export function analyse(cfg: BearingConfig = DEFAULT_CONFIG): PlainBearing {
  const point = heatBalance(cfg.load, cfg.width, D, cfg.psi, cfg.vg, cfg.rpm, { area: AREA, alpha: cfg.alpha, ambient: cfg.ambient });
  const pMean = cfg.load / (cfg.width * D);
  const v = (Math.PI * D * cfg.rpm) / 60000;
  return {
    cfg,
    pMean,
    v,
    point,
    c: (cfg.psi * D * 1000) / 2,
    pMax: pMean * point.film.peakRatio,
    nTransition: transitionSpeed(cfg.load, cfg.width, D, cfg.psi, cfg.vg, point.T, LIMITS.hLim),
    Sh: point.h0 / LIMITS.hLim,
    Sp: LIMITS.pLim / pMean,
    Tf: (point.mu * cfg.load * D) / 2000,
    heatPerK: cfg.alpha * AREA,
    psiGuide: psiGuide(v),
    eta40: oilViscosity(cfg.vg, 40),
    cold: bearingAt(cfg.load, cfg.width, D, cfg.psi, cfg.vg, cfg.rpm, cfg.ambient),
  };
}

/** The speed below which the film of this bearing is thinner than h_lim with the oil at T, min⁻¹. */
export const transitionAt = (cfg: BearingConfig, T: number): number => transitionSpeed(cfg.load, cfg.width, D, cfg.psi, cfg.vg, T, LIMITS.hLim);

/** The design point. */
export const J0 = analyse();

/** Sommerfeld number at the design point, recomputed from its parts (for the lesson). */
export const SO0 = sommerfeld(LOAD, B, D, PSI.mean, J0.point.eta, RPM);
