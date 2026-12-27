/**
 * The loads of the worm gearbox at a power, the bearing reactions on both shafts and the strength of what carries the
 * torque: shared by the Forces, Stress, Overload and Lab tools. World frame of params.ts: the worm along x, the mesh
 * at (0, r₁, 0) on top of the worm, the wheel above it about z through (0, a, 0).
 *
 * Running forward (worm about +x) the forces on the worm at the mesh are: F_a1 along +x (the wheel teeth push the
 * thread back), F_t1 along −z (against its turn) and F_r along −y (away from the wheel); the wheel gets the same
 * three the other way. The axial force F_a1 acting r₁ above the worm axis tilts the worm in the xy-plane, the axial
 * force F_a2 = F_t1 acting r₂ below the wheel axis tilts the wheel shaft in the yz-plane – both shift load from one
 * bearing to the other. Both pairs of tapered bearings are back to back (O): the axial force of a shaft goes into the
 * bearing whose cup it wedges the cone into, with the force that the other bearing's taper induces, 0.5·F_r/Y.
 */
import { bearingL10h, keyBearingPressure, shaftBendingStress, shaftTorsionStress, vonMisesBendingTorsion, wormForces } from '../../core/engineering';
import {
  A,
  BRG_30208,
  BRG_30211,
  CFG0,
  HUB,
  HUB_KEY,
  OUT_KEY,
  R1,
  R2,
  START_RATIO,
  WHEEL_BRG,
  WHEEL_SHAFT,
  WORM_BRG,
  WORM_SPAN,
  wormDrive,
  type WormConfig,
  type WormDrive,
} from './params';

export type V3 = [number, number, number];
type Bearing = typeof BRG_30211;

/** Bearing life asked for: a machine run 8 hours a day (estimated guidance of the catalogues, 10 000–25 000 h). */
export const L10H_REQUIRED = 12000;
/** Yield strengths, MPa (EN 10083 for the quenched and tempered steels, the core of the case-hardened worm). */
export const RE = { worm: 590, shaft: 650, hub: 430, key: 430 };
/** Allowable flank pressure of a key in a steel hub under a steady load, MPa (DIN 6892, estimated for the model). */
export const KEY_P_ALLOWED = 150;
/** Breakdown torque of the motor against its rated torque (IEC 60034 class N, catalogue value of the size). */
export const BREAKDOWN = 2.8;
/** The diameters where the shafts are weakest: the worm root, the wheel shaft under the hub, the output end. */
const D_HUB_SEAT = WHEEL_SHAFT[2][2];
const D_OUT = WHEEL_SHAFT[WHEEL_SHAFT.length - 1][2];

/** Equivalent load of a tapered roller bearing (ISO 281): P = F_r when F_a/F_r ≤ e, else 0.4·F_r + Y·F_a. */
export function taperedLoad(b: Bearing, Fr: number, Fa: number): number {
  return Fa / Math.max(Fr, 1e-9) <= b.e ? Fr : 0.4 * Fr + b.Y * Fa;
}

export interface ShaftLoads {
  /** Radial reactions of the two bearings (vectors in the world frame, on the shaft) and their sizes, N. */
  R: [V3, V3];
  Fr: [number, number];
  /** The axial force each bearing takes (external plus the force induced by the other one), N. */
  Fa: [number, number];
  /** Equivalent loads and L10h of the two bearings. */
  P: [number, number];
  L10h: [number, number];
  /** Largest bending moment in the shaft (at the mesh), N·m. */
  M: number;
}

export interface WormLoads {
  d: WormDrive;
  power: number;
  forces: WormDrive['forces'];
  /** The worm: bearing 0 = the 30211 at the motor end (x = −135), 1 = the 30208 at the fan end. */
  worm: ShaftLoads;
  /** The wheel shaft: bearing 0 = B at the back (z = −80), 1 = A in the cover (z = +80), both 30211. */
  wheel: ShaftLoads;
  /** Torques: worm, wheel (N·m) and the stresses that carry them, MPa. */
  T1: number;
  T2: number;
  wormSigma: number;
  wormTau: number;
  wormVM: number;
  shaftTau: number;
  outTau: number;
  hubKeyP: number;
  outKeyP: number;
  /** The contact stress at this power (DIN 3996, with Ks). */
  sigmaH: number;
}

/**
 * The loads of the gearbox at a power, kW (the configuration gives the starts and the speed). `reverse` runs the
 * worm the other way: every force at the mesh changes its sign, so the other tapered bearing takes the thrust.
 */
export function wormLoads(cfg: WormConfig = CFG0, power = cfg.power, reverse = false): WormLoads {
  const d = wormDrive({ ...cfg, power: Math.max(power, 1e-6) });
  const s = reverse ? -1 : 1;
  const f = wormForces(d.T1, d.pair.d1, d.pair.gamma, d.mu, 20);
  const n1 = cfg.rpm;
  // ---- The worm. Forces at (0, r₁, 0): F_a1 (+x), F_t1 (−z), F_r (−y).
  const half = WORM_SPAN / 2;
  const tilt = (R1 * f.Fa1) / WORM_SPAN; // the axial force r₁ above the axis, as a couple on the bearings
  const yIn = f.Fr / 2 - s * tilt;
  const yOut = f.Fr / 2 + s * tilt;
  const zW = (s * f.Ft1) / 2;
  const wR: [V3, V3] = [
    [0, yIn, zW],
    [0, yOut, zW],
  ];
  const wFr: [number, number] = [Math.hypot(yIn, zW), Math.hypot(yOut, zW)];
  const brgW: [Bearing, Bearing] = [BRG_30211, BRG_30208];
  // The pairs are back to back (O, the cups' thick ends facing each other): forward the worm is pushed towards +x,
  // which wedges the cone of the 30211 at the motor end into its cup; reverse, the 30208 at the fan end.
  const takesW = s > 0 ? 0 : 1;
  const wFa: [number, number] = [0, 0];
  wFa[takesW] = f.Fa1 + (0.5 * wFr[1 - takesW]) / brgW[1 - takesW].Y;
  wFa[1 - takesW] = (0.5 * wFr[1 - takesW]) / brgW[1 - takesW].Y;
  const wP: [number, number] = [taperedLoad(brgW[0], wFr[0], wFa[0]), taperedLoad(brgW[1], wFr[1], wFa[1])];
  const wL: [number, number] = [bearingL10h(brgW[0].C, wP[0], 'roller', n1), bearingL10h(brgW[1].C, wP[1], 'roller', n1)];
  const wM = (Math.hypot(Math.max(Math.abs(yIn), Math.abs(yOut)), Math.abs(zW)) * half) / 1000;
  // ---- The wheel shaft. Forces at (0, −r₂, 0) in its frame: F_t2 (−x), F_a2 (+z), F_r (+y).
  const spanW = WHEEL_BRG.a - WHEEL_BRG.b;
  const tiltW = (R2 * f.Fa2) / spanW;
  const yB = -f.Fr / 2 + s * tiltW;
  const yA = -f.Fr / 2 - s * tiltW;
  const xW = (s * f.Ft2) / 2;
  const hR: [V3, V3] = [
    [xW, yB, 0],
    [xW, yA, 0],
  ];
  const hFr: [number, number] = [Math.hypot(xW, yB), Math.hypot(xW, yA)];
  // Forward F_a2 pushes the wheel towards +z, into bearing B at the back; reverse, into A in the cover.
  const takesH = s > 0 ? 0 : 1;
  const hFa: [number, number] = [0, 0];
  hFa[takesH] = f.Fa2 + (0.5 * hFr[1 - takesH]) / BRG_30211.Y;
  hFa[1 - takesH] = (0.5 * hFr[1 - takesH]) / BRG_30211.Y;
  const hP: [number, number] = [taperedLoad(BRG_30211, hFr[0], hFa[0]), taperedLoad(BRG_30211, hFr[1], hFa[1])];
  const n2 = Math.max(d.n2, 1e-6);
  const hL: [number, number] = [bearingL10h(BRG_30211.C, hP[0], 'roller', n2), bearingL10h(BRG_30211.C, hP[1], 'roller', n2)];
  const hM = (Math.max(hFr[0], hFr[1]) * (spanW / 2)) / 1000;
  // ---- What carries the torque.
  const wormSigma = shaftBendingStress(wM, d.pair.df1);
  const wormTau = shaftTorsionStress(d.T1, d.pair.df1);
  const T2 = Math.max(d.T2, 1e-6);
  return {
    d,
    power,
    forces: f,
    worm: { R: wR, Fr: wFr, Fa: wFa, P: wP, L10h: wL, M: wM },
    wheel: { R: hR, Fr: hFr, Fa: hFa, P: hP, L10h: hL, M: hM },
    T1: d.T1,
    T2: d.T2,
    wormSigma,
    wormTau,
    wormVM: vonMisesBendingTorsion(wormSigma, wormTau),
    shaftTau: shaftTorsionStress(d.T2, D_HUB_SEAT),
    outTau: shaftTorsionStress(d.T2, D_OUT),
    hubKeyP: keyBearingPressure(T2, HUB.bore, HUB_KEY.h, HUB_KEY.t1, HUB_KEY.L - HUB_KEY.b),
    outKeyP: keyBearingPressure(T2, D_OUT, OUT_KEY.h, OUT_KEY.t1, OUT_KEY.L - OUT_KEY.b),
    sigmaH: d.sigmaH,
  };
}

/** The load at the start of the motor: the starting torque, START_RATIO × the rated one. */
export const startLoads = (cfg: WormConfig = CFG0): WormLoads => wormLoads(cfg, cfg.power * START_RATIO);

/** Mesh point and the bearing positions in the world frame. */
export const MESH: V3 = [0, R1, 0];
export const WORM_BRG_AT: [V3, V3] = [
  [WORM_BRG.in, 0, 0],
  [WORM_BRG.out, 0, 0],
];
export const WHEEL_BRG_AT: [V3, V3] = [
  [0, A, WHEEL_BRG.b],
  [0, A, WHEEL_BRG.a],
];
