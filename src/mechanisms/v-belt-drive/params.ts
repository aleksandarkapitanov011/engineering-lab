/**
 * Every dimension and number of the V-belt drive in one place (mm, N, N·m, kW, m/s, rad).
 *
 * The same 7.5 kW four-pole motor (IEC frame 132, shaft ø38 × 80) as the jaw coupling stands on two slide rails and
 * drives a radial fan through two narrow V-belts SPA: a ø140 pulley on the motor, a ø200 pulley on the fan shaft,
 * both held on their shafts by taper bushes 1610 with a key. The fan shaft runs in two pillow-block ball bearings on
 * a pedestal; the impeller hangs on its far end inside the spiral housing. The fan is up and to the left of the
 * motor, the line of centres rises at 30°, so the tight side of the belts – the lower strand – pulls the motor
 * pulley from below and the slack side sags on top, where it adds to the arc of contact.
 *
 * World frame: z along the shafts (+z towards the viewer: the pulleys are in front, the machines behind), y up, the
 * motor shaft axis on x = y = 0, the fan shaft at (FAN.x, FAN.y). The belts run in the plane z = BELT_Z. The motor
 * turns counter-clockwise seen from the front (positive about +z), and so does the fan.
 *
 * Belt data are of the standard SPA section (ISO 4184 / DIN 7753-1, grooves after ISO 4183). The rated power of one
 * belt, the arc and length factors, the service factor and the tensioning method are those of a narrow V-belt
 * design manual (Mitsuboshi, DIN 7753 / ISO 4184 design manual: tables 2-1, 2-6, 2-8, 2-32 and 3-5) – one maker’s
 * published table, typical of the class; another maker’s belt rates differently. The fan, the pedestal, the pillow
 * blocks and the taper bushes are representative unbranded sizes (estimated).
 */
import {
  arcCorrectionFactor,
  beltCentreDistance,
  beltDatumLength,
  beltForces,
  beltSpeed,
  beltsNeeded,
  eulerLimit,
  keyBearingPressure,
  keyEffectiveLength,
  parallelKeyFor,
  radToDeg,
  torqueFromPower,
  wrapAngle,
  type BeltForces,
} from '../../core/engineering';

/** The motor: 7.5 kW at 1450 min⁻¹ (the motor of the jaw coupling). */
export const POWER_KW = 7.5;
export const RPM = 1450;
/** Starting torque of the motor as a multiple of its rated torque (a typical IE3 four-pole motor, estimated). */
export const START_RATIO = 2.3;
/**
 * Service factor Ks: a fan up to 7.5 kW driven by an AC motor with normal starting torque, 16–24 hours a day
 * (manual table 2-1); no idler, a clean dry room.
 */
export const KS = 1.2;
/** Slip of a well-tensioned V-belt drive, about 1 % (the fan turns that much slower than the ratio says). */
export const SLIP = 0.01;

/** Narrow V-belt SPA (ISO 4184): sizes of the belt and of its groove (ISO 4183), mass per metre and test constant. */
export const SPA = {
  /** Top width and height of the belt. */
  top: 12.7,
  height: 10,
  /** Datum width: the width at the datum line, where the belt’s length and the pulley’s datum diameter are taken. */
  bd: 11,
  /** Distance of the datum line under the top of the belt. */
  datumBelow: 2.3,
  /** Groove: depth above the datum line b, depth below it h, pitch of the grooves e, edge distance f. */
  b: 2.75,
  h: 11,
  e: 15,
  f: 10,
  /** Groove angle: 34° up to a datum diameter of 118 mm, 38° above. */
  angle: (dd: number): number => (dd <= 118 ? 34 : 38),
  /** Smallest datum diameter of the small pulley the maker allows. */
  ddMin: 90,
  /** Mass of the belt per metre, kg/m, and the constant Y of the deflection test, N (manual table 3-5). */
  mass: 0.13,
  Y: 26.1,
};

/** Datum diameters of the two pulleys (ISO 4183 standard sizes). */
export const D1 = 140;
export const D2 = 200;
/** Datum length of the belts (an ISO 4184 preferred length) and the number of belts. */
export const LD = 1400;
/** Preferred datum lengths of SPA belts (ISO 4184), mm. */
export const SPA_LENGTHS = [800, 850, 900, 950, 1000, 1060, 1120, 1180, 1250, 1320, 1400, 1500, 1600, 1700, 1800, 1900, 2000, 2120, 2240, 2360, 2500];

/**
 * Basic power rating of one SPA belt on the small pulley at 1450 min⁻¹, kW, by datum diameter (manual table 2-32),
 * and the addition for the speed ratio (the slower driven pulley bends the belt less): 1.01–1.05, 1.06–1.26,
 * 1.27–1.57, above 1.57.
 */
export const SPA_RATING_1450: Record<number, number> = { 118: 4.03, 125: 4.52, 132: 5.01, 140: 5.56, 150: 6.24, 160: 6.92, 180: 8.24, 200: 9.53 };
export const SPA_RATIO_ADD_1450 = (i: number): number => (i < 1.01 ? 0 : i <= 1.05 ? 0.05 : i <= 1.26 ? 0.31 : i <= 1.57 ? 0.44 : 0.54);
/** Length factor c₃ of SPA belts (manual table 2-8): the upper end of each band of datum lengths and its factor. */
export const SPA_LENGTH_FACTOR: [number, number][] = [
  [850, 0.81], [950, 0.83], [1060, 0.85], [1185, 0.87], [1325, 0.89], [1500, 0.91], [1700, 0.93], [1900, 0.95], [2120, 0.96], [2370, 0.98], [2650, 1],
];
export const lengthFactor = (Ld: number): number => {
  const band = SPA_LENGTH_FACTOR.find(([up]) => Ld <= up);
  if (!band) throw new RangeError(`no SPA length factor for ${Ld} mm`);
  return band[1];
};

/** Effective friction coefficient of the belt in its groove, chosen so that e^(μ′π) = 5 – the ratio the catalogue method works with. */
export const MU_EFF = Math.log(5) / Math.PI;
/** Bare friction coefficient of rubber on cast iron that gives this μ′ in a 38° groove (μ = μ′·sin 19°). */
export const MU = MU_EFF * Math.sin((19 * Math.PI) / 180);

/** Slope of the line of centres: the fan is up and to the left of the motor. */
export const INCLINE_DEG = 30;
/** Plane of the belts (between the two grooves) and the faces of the pulleys. */
export const BELT_Z = 57.5;
export const PULLEY_W = SPA.e + 2 * SPA.f;

/** Taper bush 1610 (generic size): length, outside diameter at the large end, the taper, the grub screws. */
export const BUSH = { L: 25.4, D: 57, halfAngleDeg: 4, boreMax: 42, screwD: 9.5, screwTorque: 20 };
/** Bores: the motor shaft ø38 k6 and the fan shaft ø40 h7 at the pulley. */
export const BORE = { motor: 38, fan: 40 };
export const KEY_MOTOR = { ...parallelKeyFor(BORE.motor), L: 25 };
export const KEY_FAN = { ...parallelKeyFor(BORE.fan), L: 25 };

/** Pillow-block ball bearing for a ø40 shaft: centre height, base length and width, bolt spacing, housing radius. */
export const PILLOW = { H: 49.2, L: 196, A: 52, J: 136, R: 46, bolt: 16 };
/** z of the two pillow blocks on the fan shaft (drive end, far end). */
export const PILLOW_Z = [-20, -300];
/** The fan: impeller radius, housing (tongue and outlet radius, its z-span), the inlet. */
export const FAN_WHEEL = { r: 250, blades: 10, z0: -680, z1: -470 };
export const HOUSING = { rT: 280, rE: 400, z0: -700, z1: -440, tongueDeg: 110, ductL: 330, inletR: 170 };
/** Top of the base frame and its outline. The motor stands on slide rails 40 mm high. */
export const RAIL_H = 40;
export const BASE_TOP = -132 - RAIL_H;
export const BASE = { x0: -770, x1: 240, z0: -730, z1: 120, h: 80 };
/** Slide rails under the two rows of motor feet: their length and how far the motor may travel on them. */
export const RAIL = { L: 420, w: 60, travel: 50 };

/** The drive and the numbers computed from it. */
export interface DriveConfig {
  power: number;
  rpm: number;
  d1: number;
  d2: number;
  Ld: number;
  Ks: number;
}

export interface Drive {
  cfg: DriveConfig;
  /** Torque of the motor and of the fan shaft (ideal), N·m; the start torque. */
  T1: number;
  T2: number;
  Tstart: number;
  /** Ratio d₂/d₁ and the fan speed with the slip, min⁻¹. */
  i: number;
  n2: number;
  /** Belt speed, m/s. */
  v: number;
  /** Design power P_d = P·Ks, kW. */
  Pd: number;
  /** Centre distance, the arc of contact on the small and on the large pulley (rad), the arc factor c₁, the length factor c₃. */
  a: number;
  beta1: number;
  beta2: number;
  c1: number;
  c3: number;
  /** Rated power of one belt: basic, ratio addition, and corrected by c₁·c₃, kW. */
  Pbasic: number;
  Padd: number;
  Pbelt: number;
  /** Belts needed (exact) and fitted. */
  zExact: number;
  z: number;
  /** Forces at the design power, the least static tension and the shaft loads. */
  forces: BeltForces;
  /** Effective pull of all belts at the motor’s rated power, N. */
  FuRated: number;
  /** Euler–Eytelwein limit e^(μ′β₁) and the ratio (F₁ − F_c)/(F₂ − F_c) the method asks for. */
  euler: number;
  ratio: number;
  /** Free span between the tangent points, mm; the deflection of the test (1.6 mm per 100 mm of span) and its force range, N. */
  span: number;
  deflection: number;
  testMin: number;
  testMax: number;
  /** Pressure on the keys, MPa (the bush grips by friction; the key carries the torque only if it slips). */
  keyMotorP: number;
  keyFanP: number;
}

export const CFG0: DriveConfig = { power: POWER_KW, rpm: RPM, d1: D1, d2: D2, Ld: LD, Ks: KS };

/** Basic rating of one SPA belt for a small pulley of datum diameter d at 1450 min⁻¹ (straight lines between the table rows). */
export function basicRating(d: number): number {
  const keys = Object.keys(SPA_RATING_1450).map(Number).sort((x, y) => x - y);
  if (d < keys[0] || d > keys[keys.length - 1]) throw new RangeError(`no SPA rating for ø${d}`);
  for (let k = 1; k < keys.length; k++)
    if (d <= keys[k]) {
      const [x0, x1] = [keys[k - 1], keys[k]];
      return SPA_RATING_1450[x0] + ((SPA_RATING_1450[x1] - SPA_RATING_1450[x0]) * (d - x0)) / (x1 - x0);
    }
  return SPA_RATING_1450[keys[keys.length - 1]];
}

export function driveFor(cfg: DriveConfig): Drive {
  const T1 = torqueFromPower(cfg.power, cfg.rpm);
  const i = cfg.d2 / cfg.d1;
  const v = beltSpeed(cfg.d1, cfg.rpm);
  const Pd = cfg.power * cfg.Ks;
  const a = beltCentreDistance(cfg.Ld, cfg.d1, cfg.d2);
  const beta1 = wrapAngle(cfg.d1, cfg.d2, a);
  const c1 = arcCorrectionFactor(cfg.d1, cfg.d2, a);
  const c3 = lengthFactor(cfg.Ld);
  // The table is for 1450 min⁻¹; at another speed the rating is scaled with it (a rough first estimate).
  const Pbasic = basicRating(cfg.d1) * (cfg.rpm / 1450);
  const Padd = SPA_RATIO_ADD_1450(i) * (cfg.rpm / 1450);
  const Pbelt = (Pbasic + Padd) * c1 * c3;
  const z = beltsNeeded(Pd, Pbasic + Padd, c1, c3);
  const forces = beltForces(Pd, z, v, c1, SPA.mass, beta1);
  const span = Math.sqrt(a * a - (cfg.d2 - cfg.d1) ** 2 / 4);
  const keyP = (d: number, k: { b: number; h: number; t1: number; L: number }, T: number): number =>
    keyBearingPressure(T, d, k.h, k.t1, keyEffectiveLength(k.L, k.b, 'A'));
  return {
    cfg,
    T1,
    T2: T1 * i,
    Tstart: T1 * START_RATIO,
    i,
    n2: (cfg.rpm / i) * (1 - SLIP),
    v,
    Pd,
    a,
    beta1,
    beta2: 2 * Math.PI - beta1,
    c1,
    c3,
    Pbasic,
    Padd,
    Pbelt,
    zExact: Pd / Pbelt,
    z,
    forces,
    FuRated: (1000 * cfg.power) / v,
    euler: eulerLimit(MU_EFF, beta1),
    ratio: (forces.F1 - forces.Fc) / (forces.F2 - forces.Fc),
    span,
    deflection: 0.016 * span,
    testMin: (forces.T0 + SPA.Y) / 16,
    testMax: (1.5 * forces.T0 + SPA.Y) / 16,
    keyMotorP: keyP(BORE.motor, KEY_MOTOR, T1),
    keyFanP: keyP(BORE.fan, KEY_FAN, T1 * i),
  };
}

export const D0 = driveFor(CFG0);
/** The arc of contact on the small pulley in degrees, for the texts. */
export const BETA1_DEG = radToDeg(D0.beta1);

/** The fan shaft centre: on the line of centres at 30° up and to the left of the motor. */
export const FAN = {
  x: -D0.a * Math.cos((INCLINE_DEG * Math.PI) / 180),
  y: D0.a * Math.sin((INCLINE_DEG * Math.PI) / 180),
};
/** Datum radii of the pulleys. */
export const R1 = D1 / 2;
export const R2 = D2 / 2;

/** Check: the datum length is consistent with the geometry used for the model. */
export const LD_CHECK = beltDatumLength(D1, D2, D0.a);

/**
 * The idler (tensioner): a grooved SPA pulley ø112 inside the loop, on the slack (upper) strand 60 % of the way from
 * the motor to the fan, pushed out against the strand by 12 mm. A grooved idler runs inside the loop, on the flanks of
 * the belts like a pulley – one on their backs would bend them the wrong way and shorten their life – and on the
 * slack side, where the pull is smallest. It sits as near the large pulley as its rim allows, because an inside idler
 * takes a little of the arc of contact from both pulleys. It runs on two ball bearings 6205-2RS on a stub ø25 held in
 * a slotted arm on the fan pedestal: in the slot it moves along the push to take up the stretch of the belts as they
 * run in, so the motor need not be moved again. The 12 mm make the loop 0.7 mm longer and take about 3° from the
 * arc on the small pulley; both are left out of the belt calculation, which stays that of the open drive (estimated:
 * c₁ changes by less than 1 %).
 */
export const IDLER = { d: 112, at: 0.6, push: 12, bore: 25, bearing: '6205-2RS', bearingW: 15, bearingD: 52 };

/** The outward normal of the belt from circle (ca, ra) to circle (cb, rb), going counter-clockwise round both. */
function tangentNormal(ca: [number, number], ra: number, cb: [number, number], rb: number): [number, number] {
  const dx = cb[0] - ca[0];
  const dy = cb[1] - ca[1];
  const l = Math.hypot(dx, dy);
  const u: [number, number] = [dx / l, dy / l];
  const sn = (ra - rb) / l;
  const cs = Math.sqrt(1 - sn * sn);
  return [cs * u[1] + sn * u[0], -cs * u[0] + sn * u[1]];
}

/** The centre of the idler: off the open slack strand by its datum radius less the push. */
export const IDLER_C: [number, number] = (() => {
  const nb = tangentNormal([0, 0], R1, [FAN.x, FAN.y], R2);
  const a: [number, number] = [R1 * nb[0], R1 * nb[1]];
  const b: [number, number] = [FAN.x + R2 * nb[0], FAN.y + R2 * nb[1]];
  const k = IDLER.d / 2 - IDLER.push;
  return [a[0] + (b[0] - a[0]) * IDLER.at - nb[0] * k, a[1] + (b[1] - a[1]) * IDLER.at - nb[1] * k];
})();

/** The pulleys the belt runs round, counter-clockwise from the front: the motor, the idler, the fan. */
const LOOP_CIRCLES: { c: [number, number]; r: number }[] = [
  { c: [0, 0], r: R1 },
  { c: IDLER_C, r: IDLER.d / 2 },
  { c: [FAN.x, FAN.y], r: R2 },
];

/** Outward normals of the three free spans: motor → idler, idler → fan, fan → motor (the tight side). */
export const SPAN_NORMALS = LOOP_CIRCLES.map((q, i) => {
  const nx = LOOP_CIRCLES[(i + 1) % 3];
  return tangentNormal(q.c, q.r, nx.c, nx.r);
});

/** The arcs of contact with the idler in the loop: on the small pulley, on the idler, on the large pulley (rad). */
export const LOOP_ARCS = LOOP_CIRCLES.map((_, i) => {
  const nIn = SPAN_NORMALS[(i + 2) % 3];
  const nOut = SPAN_NORMALS[i];
  let a = Math.atan2(nOut[1], nOut[0]) - Math.atan2(nIn[1], nIn[0]);
  while (a < 0) a += 2 * Math.PI;
  return a;
});

/**
 * The datum line of the belt as a closed loop, counter-clockwise seen from the front – the way the belt runs: round
 * the motor pulley, up the slack upper strand over the idler to the fan pulley, round it and back along the tight
 * lower strand. Returns points with the outward normal (in the xy plane) and the running length s from the start.
 */
export function beltLoop(step = 4): { p: [number, number]; n: [number, number]; s: number }[] {
  const out: { p: [number, number]; n: [number, number]; s: number }[] = [];
  let s = 0;
  let last: [number, number] | null = null;
  const push = (p: [number, number], n: [number, number]): void => {
    if (last) s += Math.hypot(p[0] - last[0], p[1] - last[1]);
    out.push({ p, n, s });
    last = p;
  };
  for (let i = 0; i < 3; i++) {
    const { c, r } = LOOP_CIRCLES[i];
    const nIn = SPAN_NORMALS[(i + 2) % 3];
    const nOut = SPAN_NORMALS[i];
    const a0 = Math.atan2(nIn[1], nIn[0]);
    const a1 = a0 + LOOP_ARCS[i];
    // Round the pulley from where the incoming span meets it to where the outgoing one leaves.
    const k = Math.max(2, Math.ceil(((a1 - a0) * r) / step));
    for (let j = 0; j <= k; j++) {
      const t = a0 + ((a1 - a0) * j) / k;
      push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)], [Math.cos(t), Math.sin(t)]);
    }
    // Along the free span to the next pulley.
    const nx = LOOP_CIRCLES[(i + 1) % 3];
    const pa: [number, number] = [c[0] + r * nOut[0], c[1] + r * nOut[1]];
    const pb: [number, number] = [nx.c[0] + nx.r * nOut[0], nx.c[1] + nx.r * nOut[1]];
    const m = Math.max(1, Math.ceil(Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) / (step * 6)));
    for (let j = 1; j < m; j++) push([pa[0] + ((pb[0] - pa[0]) * j) / m, pa[1] + ((pb[1] - pa[1]) * j) / m], nOut);
  }
  // Close the loop.
  const first = out[0].p;
  s += Math.hypot(first[0] - last![0], first[1] - last![1]);
  out.push({ p: [first[0], first[1]], n: out[0].n, s });
  return out;
}
