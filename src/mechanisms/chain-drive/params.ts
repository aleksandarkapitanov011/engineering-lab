/**
 * Every dimension and number of the roller chain drive in one place (mm, N, N·m, kW, m/s, rad).
 *
 * The 7.5 kW four-pole motor of the other drives (IEC frame 132, here flange mounted, B5) drives an inline helical
 * gear unit of ratio 7. On its output shaft ø45 sits the small sprocket of 19 teeth; a simplex roller chain ISO 606
 * 16A-1 (pitch 25.4 mm, 88 links) carries the drive to a sprocket of 38 teeth on the shaft of the head drum of a belt
 * conveyor, which runs in two pillow blocks on pedestals. The gearmotor stands on two slide rails: moved along them
 * it sets the sag of the chain. The drum is up and to the right of the gear unit, the line of centres rises at 15°;
 * the tight side of the chain is the upper one and the slack side hangs below, as a chain drive should run.
 *
 * World frame: z along the shafts (+z towards the viewer: the sprockets are in front, the machines behind), y up, the
 * gear unit's output axis on x = y = 0, the drum shaft at (DRUM.x, DRUM.y). The chain runs in the plane z = CHAIN_Z.
 * Both shafts turn counter-clockwise seen from the front (positive about +z).
 *
 * Chain data are those of ISO 606 for 16A-1 (the A series, the same chain as ANSI No. 80); its rated power comes
 * from the American Chain Association equations (Shigley, eqs. 17-32/17-33), the same basis as the rating charts of
 * ISO 10823. The gear unit, the drum, the pillow blocks and the pedestals are representative unbranded sizes
 * (estimated).
 */
import {
  chainCentreDistance,
  chainForces,
  chainRating,
  chainSpeed,
  chainWearLimit,
  chordalRise,
  keyBearingPressure,
  keyEffectiveLength,
  parallelKeyFor,
  polygonVariation,
  radToDeg,
  sprocketPitchDiameter,
  torqueFromPower,
  wrapAngle,
  type ChainForces,
  type ChainRating,
} from '../../core/engineering';

/** The motor: 7.5 kW at 1450 min⁻¹ (the motor of the jaw coupling and the V-belt drive). */
export const POWER_KW = 7.5;
export const RPM = 1450;
/** Starting torque of the motor as a multiple of its rated torque (a typical IE3 four-pole motor, estimated). */
export const START_RATIO = 2.3;
/** The inline helical gear unit: two stages, ratio 7, efficiency 96 %. */
export const GEAR_I = 7;
export const GEAR_ETA = 0.96;
/** Efficiency of a lubricated roller chain drive. */
export const CHAIN_ETA = 0.98;
/**
 * Service factor: a belt conveyor fed evenly is a smooth load, an electric motor a smooth driver, up to 10 hours a
 * day – 1.0 (the first column of the ISO 10823 / ACA service factor table).
 */
export const KS = 1.0;
/** Shaft load factor of a chain drive close to horizontal: the shafts carry about 1.15 × the pull. */
export const K_SHAFT = 1.15;

/**
 * Roller chain ISO 606 16A-1: pitch p, roller diameter d₁, inner width b₁, pin diameter d₂, depth of the inner and the
 * outer plates h₂ and h₃, width over the inner link b₂, thickness of a plate t, the least tensile strength F_u (N),
 * mass per metre q (kg/m).
 */
export const CHAIN = { name: '16A-1', p: 25.4, d1: 15.88, b1: 15.75, d2: 7.94, h2: 24.13, h3: 20.83, b2: 22.61, t: 3.2, Fu: 55600, q: 2.6 };
/** Bearing area of a joint: pin diameter × width over the inner link, mm². */
export const JOINT_AREA = CHAIN.d2 * CHAIN.b2;
/** Teeth of the two sprockets and links of the chain (an even number, so no cranked link is needed). */
export const Z1 = 19;
export const Z2 = 38;
export const LINKS = 88;
/** Sag of the slack side as a share of its span: 2 % is the usual setting of a near-horizontal drive. */
export const SAG_RATIO = 0.02;
/** Slope of the line of centres: the drum is up and to the right of the gear unit. */
export const INCLINE_DEG = 15;

/** Plane of the chain (middle of the sprocket teeth) and the width of a tooth (0.95 · b₁, ISO 606). */
export const CHAIN_Z = 58.5;
export const TOOTH_W = 15;

/** Bores and keys: the output shaft of the gear unit ø45 k6, the drum shaft ø55 at the sprocket. */
export const BORE = { out: 45, drum: 55 };
export const KEY_OUT = { ...parallelKeyFor(BORE.out), L: 56 };
export const KEY_DRUM = { ...parallelKeyFor(BORE.drum), L: 70 };
/** Hubs of the sprockets: outside diameter and the z-span (the plate is at the front end of the hub). */
export const HUB1 = { D: 80, z0: 6, z1: CHAIN_Z + TOOTH_W / 2 };
export const HUB2 = { D: 95, z0: CHAIN_Z + TOOTH_W / 2 - 75, z1: CHAIN_Z + TOOTH_W / 2 };

/** The gear unit: the output shaft height over its feet, the half-width and the length of the housing. */
export const GEAR = { H: 160, half: 140, top: 150, z0: -262, z1: 0, footT: 22, footW: 330, footZ0: -240, footZ1: -24 };
/** The output shaft: from the face of the gear unit (z = 0) to its end, under the end washer. */
export const OUT_SHAFT_END = HUB1.z1;
/** Pillow blocks with insert bearings for ø55 (size 211): centre height, base length, base width, bolt spacing, housing radius. */
export const PILLOW = { H: 63.5, L: 219, A: 55, J: 171, R: 60, bolt: 20 };
/** z of the two pillow blocks on the drum shaft (sprocket end, far end). */
export const PILLOW_Z = [-55, -705];
/** The head drum: radius of the steel shell and of the rubber lagging, its z-span. */
export const DRUM_SHELL = { r: 150, lagging: 10, z0: -630, z1: -130 };
/** The drum shaft: ø55 at the bearings and the sprocket, ø65 through the drum. */
export const DRUM_SHAFT = { z0: -750, z1: HUB2.z1, rIn: 32.5 };
/** Top of the base frame. The gear unit stands on slide rails 40 mm high. */
export const RAIL_H = 40;
export const BASE_TOP = -GEAR.H - RAIL_H;
export const BASE = { x0: -260, x1: 1000, z0: -790, z1: 110, h: 80 };
/** Slide rails under the gear unit feet: their length and the travel of the gearmotor on them. */
export const RAIL = { L: 440, w: 60, travel: 40 };

/** The drive and the numbers computed from it. */
export interface DriveConfig {
  power: number;
  rpm: number;
  gear: number;
  z1: number;
  z2: number;
  links: number;
  Ks: number;
}

export interface Drive {
  cfg: DriveConfig;
  /** Speed of the small sprocket and of the drum, min⁻¹. */
  n1: number;
  n2: number;
  /** Power at the small sprocket and the torques of the two sprockets (N·m); the start torque at the small one. */
  P1: number;
  T1: number;
  T2: number;
  Tstart: number;
  /** Ratio z₂/z₁. */
  i: number;
  /** Pitch diameters, tip diameters and root diameters of the two sprockets. */
  d1: number;
  d2: number;
  da1: number;
  da2: number;
  df1: number;
  df2: number;
  /** Mean chain speed, m/s. */
  v: number;
  /** The rated power of the chain on the small sprocket and the design power P·Ks, kW; their ratio. */
  rating: ChainRating;
  Pd: number;
  ratingSafety: number;
  /** Forces at the power on the small sprocket. */
  forces: ChainForces;
  /** Static safety: least tensile strength over the tight side, running and at a start. */
  staticSafety: number;
  startSafety: number;
  /** Pressure in a joint, MPa. */
  jointP: number;
  /** Centre distance of the chain without sag (the link formula) and the one the model is set to, mm. */
  aTaut: number;
  a: number;
  /** Arcs of contact on the small and the large sprocket, rad. */
  beta1: number;
  beta2: number;
  /** Polygon effect of the small sprocket: speed variation and chordal rise (mm). */
  polygon: number;
  rise: number;
  /** Length of the chain and how much it may grow by wear before it is replaced, mm. */
  length: number;
  wearLimit: number;
  /** Pressure on the keys, MPa. */
  keyOutP: number;
  keyDrumP: number;
}

export const CFG0: DriveConfig = { power: POWER_KW, rpm: RPM, gear: GEAR_I, z1: Z1, z2: Z2, links: LINKS, Ks: KS };

/** Tip diameter of a sprocket by the common catalogue rule d_a = p·(0.6 + cot(180°/z)) – inside the ISO 606 range. */
export const tipDiameter = (z: number): number => CHAIN.p * (0.6 + 1 / Math.tan(Math.PI / z));

export function driveFor(cfg: DriveConfig, a?: number): Drive {
  const n1 = cfg.rpm / cfg.gear;
  const P1 = cfg.power * GEAR_ETA;
  const T1 = torqueFromPower(P1, n1);
  const i = cfg.z2 / cfg.z1;
  const d1 = sprocketPitchDiameter(CHAIN.p, cfg.z1);
  const d2 = sprocketPitchDiameter(CHAIN.p, cfg.z2);
  const v = chainSpeed(CHAIN.p, cfg.z1, n1);
  const rating = chainRating(CHAIN.p, cfg.z1, n1);
  const Pd = P1 * cfg.Ks;
  const forces = chainForces(P1, v, CHAIN.q, K_SHAFT);
  const aTaut = chainCentreDistance(CHAIN.p, cfg.z1, cfg.z2, cfg.links);
  const aa = a ?? aTaut;
  const beta1 = wrapAngle(d1, d2, aa);
  const keyP = (d: number, k: { b: number; h: number; t1: number; L: number }, T: number): number =>
    keyBearingPressure(T, d, k.h, k.t1, keyEffectiveLength(k.L, k.b, 'A'));
  const T2 = T1 * i * CHAIN_ETA;
  return {
    cfg,
    n1,
    n2: n1 / i,
    P1,
    T1,
    T2,
    Tstart: T1 * START_RATIO,
    i,
    d1,
    d2,
    da1: tipDiameter(cfg.z1),
    da2: tipDiameter(cfg.z2),
    df1: d1 - CHAIN.d1,
    df2: d2 - CHAIN.d1,
    v,
    rating,
    Pd,
    ratingSafety: rating.rated / Pd,
    forces,
    staticSafety: CHAIN.Fu / forces.F1,
    startSafety: CHAIN.Fu / (forces.F * START_RATIO + forces.Fc),
    jointP: forces.F / JOINT_AREA,
    aTaut,
    a: aa,
    beta1,
    beta2: 2 * Math.PI - beta1,
    polygon: polygonVariation(cfg.z1),
    rise: chordalRise(CHAIN.p, cfg.z1),
    length: cfg.links * CHAIN.p,
    wearLimit: chainWearLimit(cfg.z2) * cfg.links * CHAIN.p,
    keyOutP: keyP(BORE.out, KEY_OUT, T1),
    keyDrumP: keyP(BORE.drum, KEY_DRUM, T2),
  };
}

// ------------------------------------------------------------------ The path of the chain

/**
 * The loop of the chain for sprockets of z₁ and z₂ teeth whose centres are a apart at the slope of the drive: the
 * small sprocket at the origin, the large one at (cx, cy). Measured in links λ along the way the chain runs:
 * round the small sprocket (its rollers on the pitch circle, one tooth a link), down the slack side – a straight
 * line sagging by `sag` in its middle (sin² across the span, so it leaves both sprockets along their tangent) –
 * round the large sprocket and back along the straight tight side. Each run is measured along its own length, so a
 * link spans one pitch everywhere but where it passes from a sprocket onto a run.
 */
export function loopFor(z1: number, z2: number, a: number, sag: number) {
  const p = CHAIN.p;
  const R1 = sprocketPitchDiameter(p, z1) / 2;
  const R2 = sprocketPitchDiameter(p, z2) / 2;
  const phi = (INCLINE_DEG * Math.PI) / 180;
  const cx = a * Math.cos(phi);
  const cy = a * Math.sin(phi);
  // Outer tangents: the normal of the lower run points at phi − b, of the upper one at phi + b.
  const b = Math.acos((R1 - R2) / a);
  const nLow: [number, number] = [Math.cos(phi - b), Math.sin(phi - b)];
  const nUp: [number, number] = [Math.cos(phi + b), Math.sin(phi + b)];
  const low1: [number, number] = [R1 * nLow[0], R1 * nLow[1]];
  const low2: [number, number] = [cx + R2 * nLow[0], cy + R2 * nLow[1]];
  const up2: [number, number] = [cx + R2 * nUp[0], cy + R2 * nUp[1]];
  const up1: [number, number] = [R1 * nUp[0], R1 * nUp[1]];
  const span = Math.hypot(low2[0] - low1[0], low2[1] - low1[1]);
  // The slack run hangs straight down from its chord.
  const lowAt = (t: number): [number, number] => [low1[0] + (low2[0] - low1[0]) * t, low1[1] + (low2[1] - low1[1]) * t - sag * Math.sin(Math.PI * t) ** 2];
  const SAMPLES = 160;
  const cum = [0];
  for (let k = 1, prev = lowAt(0); k <= SAMPLES; k++) {
    const q = lowAt(k / SAMPLES);
    cum.push(cum[k - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1]));
    prev = q;
  }
  const slackLen = cum[SAMPLES];
  const slackAt = (s: number): [number, number] => {
    let lo = 0;
    let hi = SAMPLES;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    return lowAt((lo + (s - cum[lo]) / Math.max(1e-9, cum[hi] - cum[lo])) / SAMPLES);
  };
  // Lengths of the four stretches in links.
  const lA1 = ((2 * Math.PI - 2 * b) * z1) / (2 * Math.PI);
  const lS = slackLen / p;
  const lA2 = (2 * b * z2) / (2 * Math.PI);
  const lU = span / p;
  const total = lA1 + lS + lA2 + lU;
  /** The roller centre λ links along the loop from the top of the small sprocket. */
  const at = (l0: number): [number, number] => {
    let l = ((l0 % total) + total) % total;
    if (l < lA1) {
      const ang = phi + b + (l * 2 * Math.PI) / z1;
      return [R1 * Math.cos(ang), R1 * Math.sin(ang)];
    }
    l -= lA1;
    if (l < lS) return slackAt(l * p);
    l -= lS;
    if (l < lA2) {
      const ang = phi - b + (l * 2 * Math.PI) / z2;
      return [cx + R2 * Math.cos(ang), cy + R2 * Math.sin(ang)];
    }
    l -= lA2;
    const t = l / lU;
    return [up2[0] + (up1[0] - up2[0]) * t, up2[1] + (up1[1] - up2[1]) * t];
  };
  /** Angles of the roller seats of each sprocket at rest (the sprocket's turn 0): a roller sits in each. */
  const phase1 = phi + b;
  const phase2 = phi - b - ((lA1 + lS) * 2 * Math.PI) / z2;
  return { R1, R2, cx, cy, phi, b, span, slackLen, lA1, lS, lA2, lU, total, at, lowAt, low1, low2, up1, up2, phase1, phase2 };
}

export type Loop = ReturnType<typeof loopFor>;

/**
 * The centre distance the drive is set to: a little shorter than the taut one, so that the slack side of the
 * chain of `links` links hangs by SAG_RATIO of its span. Found by bisection: the loop must be exactly `links` long.
 */
export function sagCentreDistance(z1: number, z2: number, links: number): { a: number; sag: number } {
  const aTaut = chainCentreDistance(CHAIN.p, z1, z2, links);
  const excess = (a: number): number => {
    const l = loopFor(z1, z2, a, SAG_RATIO * a);
    return l.total - links;
  };
  let lo = aTaut - 40;
  let hi = aTaut + 5;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (excess(mid) > 0) hi = mid;
    else lo = mid;
  }
  const a = (lo + hi) / 2;
  return { a, sag: SAG_RATIO * a };
}

const SET = sagCentreDistance(Z1, Z2, LINKS);
/** The model's drive: the centre distance set for 2 % sag. */
export const D0 = driveFor(CFG0, SET.a);
/** The loop of the chain in the model, exactly LINKS links long. */
export const LOOP = loopFor(Z1, Z2, SET.a, SAG_RATIO * SET.a);
export const SAG = SAG_RATIO * SET.a;
/** The drum shaft centre. */
export const DRUM = { x: LOOP.cx, y: LOOP.cy };
/** Pitch radii of the sprockets. */
export const R1 = D0.d1 / 2;
export const R2 = D0.d2 / 2;
/** Arc of contact on the small sprocket, degrees, for the texts. */
export const BETA1_DEG = radToDeg(D0.beta1);
