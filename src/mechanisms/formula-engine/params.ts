/**
 * Every dimension of the formula car's engine in one place (mm), and how its parts move.
 *
 * Engine frame: x forwards along the crankshaft (0 in the middle of the engine's 480 mm), y up, z to the right; the
 * origin is on the crank axis. Seen from the front the crankshaft turns clockwise.
 *
 * A bank's own frame: d out along the bores from the crank axis, w across them (+ outboard, to the exhaust side), x
 * along the crank. The left bank is the mirror image of the right one, 20 mm further back.
 *
 * [P] = published in the technical regulations for this class of power unit (see docs/formula-engine.md);
 * [C] = calculated from published values; everything else is assumed: the usual proportions of a racing engine.
 *
 * scripts/cast-engine.mjs reads this file too, so nothing here may need three.js.
 */
const deg = Math.PI / 180;
export type P2 = [number, number];
export type P3 = [x: number, y: number, z: number];

/** Scene units per mm. */
export const S = 0.1;
/** Front and rear mounting faces [P: 480 mm apart]. */
export const FACE = 240;

// ------------------------------------------------------------------------------------------------- crank, rods, pistons

/** Bore, spacing of the cylinders, deck height (the least allowed), con rod, highest compression ratio [P]. */
export const BORE = 80;
export const PITCH = 101;
export const DECK = 168;
export const ROD = 120;
export const RATIO = 16;
/** Six cylinders of 1600 cm³ (+0 / −10) [P] give the stroke [C]. */
export const STROKE = 53;
export const CRANK_R = STROKE / 2;
/** cm³ of one cylinder, and of all six [C]. */
export const SWEPT = (Math.PI * (BORE / 2) ** 2 * STROKE) / 1000;
export const VOLUME = 6 * SWEPT;
/** Room over the piston at top dead centre that gives the ratio, cm³ [C]. */
export const CHAMBER = SWEPT / (RATIO - 1);
/** Piston pin [P: 18–19], the gap between the piston's edge and the head, pin to the piston's edge. */
export const PIN_R = 9.25;
export const SQUISH = 0.8;
export const COMP = DECK - CRANK_R - ROD - SQUISH;
export const PISTON_R = BORE / 2 - 0.35;
/** The two rods of a V share a crank pin side by side: the banks stand this much apart along the crank. */
export const STAGGER = 20;
/** Middle of each throw, middle of each main bearing. */
export const THROW_X = [117, 16, -85];
export const MAIN_X = [167.5, 66.5, -34.5, -135.5];
/** Journals: radius and width [P: main at least 44.95 × 18.95, crank pin 41.95 with 17.95 for a rod]. */
export const MAIN = { r: 22.5, w: 22 };
export const CRANKPIN = { r: 21, w: 40.5 };
export const COUNTER_R = 69;
export const LINER = { r: 42.4, end: 80 };

export type Side = 'R' | 'L';
export type Kind = 'I' | 'E';
/** Lean of a bank from the vertical, clockwise seen from the front (the right bank leans to the viewer's left). */
const LEAN: Record<Side, number> = { R: -45 * deg, L: 45 * deg };

/**
 * The three crank pins stand 120° apart; with a 90° V and shared pins the cylinders fire every 90° and 150° in turn.
 * Firing order 1-4-3-6-2-5 (assumed), right bank 1-2-3 and left bank 4-5-6 from the front.
 */
export interface Cylinder {
  n: number;
  side: Side;
  throwNo: number;
  x: number;
  /** Crank angle at which it fires, rad. */
  fire: number;
}
export const CYLINDERS: Cylinder[] = [0, 90, 240, 330, 480, 570]
  .map((a, i) => ({ fire: a * deg, side: (i % 2 ? 'L' : 'R') as Side, throwNo: [0, 0, 2, 2, 1, 1][i] }))
  .map((c) => ({ ...c, n: c.throwNo + (c.side === 'R' ? 1 : 4), x: THROW_X[c.throwNo] + (c.side === 'R' ? STAGGER / 2 : -STAGGER / 2) }))
  .sort((a, b) => a.n - b.n);
export const FIRING = [...CYLINDERS].sort((a, b) => a.fire - b.fire).map((c) => c.n);
/** Where each crank pin stands at θ = 0, clockwise from the top seen from the front. */
export const PIN_AT = THROW_X.map((_, i) => LEAN.R - CYLINDERS.find((c) => c.throwNo === i && c.side === 'R')!.fire);

/** A direction seen from the front, clockwise from the top, as [y, z]. */
export const clock = (a: number): P2 => [Math.cos(a), -Math.sin(a)];
/** Engine frame ← a bank's frame. */
export function bank(side: Side, x: number, d: number, w: number): P3 {
  const k = Math.SQRT1_2;
  return [x, (d - w) * k, (d + w) * k * (side === 'R' ? 1 : -1)];
}
/** Crank pin of a cylinder with the crank at θ, [y, z]. */
export const crankPin = (throwNo: number, theta: number): P2 => clock(PIN_AT[throwNo] + theta).map((v) => v * CRANK_R) as P2;
/** From the crank axis to the piston pin along the bore. */
export function pistonPin(c: Cylinder, theta: number): number {
  const a = theta - c.fire;
  return CRANK_R * Math.cos(a) + Math.sqrt(ROD ** 2 - (CRANK_R * Math.sin(a)) ** 2);
}
/** Swing of the con rod out of the bore's line (rad), clockwise seen from the front. */
export const rodSwing = (c: Cylinder, theta: number): number => -Math.asin((CRANK_R * Math.sin(theta - c.fire)) / ROD);
export const lean = (side: Side): number => LEAN[side];

// ---------------------------------------------------------------------------------------------------------- valve gear

/**
 * Valves: radius of the head [P: 32.5–34.5 and 27–29 across], where its middle stands in the bore (x to either side, w
 * across), lean of its stem from the bore, lift, half the opening in crank degrees, where the lift peaks against the
 * top dead centre between exhaust and intake.
 */
export const VALVE = {
  I: { r: 16.5, x: 17.3, w: -14.5, lean: -10 * deg, lift: 11, half: 124 * deg, peak: 108 * deg },
  E: { r: 14, x: 15, w: 19.5, lean: 12 * deg, lift: 10, half: 122 * deg, peak: -112 * deg },
} as const;
/** The spark plug stands this far outboard of the bore's middle, between the valves. */
export const PLUG_W = 3;
/** The stem [P: at least 4.95 across]. */
export const STEM_R = 2.5;
/** Roof of the chamber: two flat faces square to the valves; its height over the deck at the bore's edge. */
const ROOF_EDGE = 0.4;
export const roof = (k: Kind, w: number): number => ROOF_EDGE + (BORE / 2 - Math.abs(w)) * Math.tan(Math.abs(VALVE[k].lean));
/** The ridge where the two faces meet. */
export const RIDGE = ((): { w: number; h: number } => {
  const [i, e] = [Math.tan(10 * deg), Math.tan(12 * deg)];
  // edge + (40 + w)·i = edge + (40 − w)·e
  const w = ((BORE / 2) * (e - i)) / (i + e);
  return { w, h: roof('E', w) };
})();
/** Middle of a valve's face, (d, w), and the unit vector up its stem. */
export const valveFace = (k: Kind): P2 => [DECK + roof(k, VALVE[k].w), VALVE[k].w];
export const valveAxis = (k: Kind): P2 => [Math.cos(VALVE[k].lean), Math.sin(VALVE[k].lean)];

/** Finger follower: from its pivot to the pads (between cam and valve), their radius; the cam's base circle. */
export const FOLLOWER = { arm: 30, pad: 6, shaft: 6 };
export const CAM_BASE = 13;
/** Gears of the timing drive: module, teeth, and the planes they stand in. */
export const TIMING = { m: 1.5, crank: 40, centre: 80, small: 50, idler: 96, cam: 50, a: [-172, -160] as P2, b: [-190, -176] as P2 };
const CAM_APART = TIMING.m * TIMING.cam;
/** Length of the valves (face to tip) that puts the two camshafts of a bank as far apart as their gears need [C]. */
export const VALVE_L = ((): number => {
  const gap = (l: number): number => {
    const at = (k: Kind): P2 => [0, 1].map((i) => valveFace(k)[i] + valveAxis(k)[i] * l) as P2;
    const [i, e] = [at('I'), at('E')];
    return Math.hypot(i[0] - e[0], i[1] - e[1]) - CAM_APART;
  };
  let [lo, hi] = [60, 160];
  for (let n = 0; n < 60; n++) {
    const mid = (lo + hi) / 2;
    if (gap(mid) > 0) hi = mid;
    else lo = mid;
  }
  return lo - 2 * FOLLOWER.pad - CAM_BASE;
})();
/** Points on a valve's axis at a distance from its face, (d, w). */
export const onValve = (k: Kind, l: number): P2 => [valveFace(k)[0] + valveAxis(k)[0] * l, valveFace(k)[1] + valveAxis(k)[1] * l];
export const camAt = (k: Kind): P2 => onValve(k, VALVE_L + 2 * FOLLOWER.pad + CAM_BASE);
/** Middle of the follower's pads with the valve shut, and its pivot: outside the cams, square to the stem at half lift. */
const padAt = (k: Kind): P2 => onValve(k, VALVE_L + FOLLOWER.pad);
const outward = (k: Kind): P2 => (k === 'I' ? [valveAxis(k)[1], -valveAxis(k)[0]] : [-valveAxis(k)[1], valveAxis(k)[0]]);
export function pivotAt(k: Kind): P2 {
  const a = valveAxis(k);
  const o = outward(k);
  const h = VALVE[k].lift / 2;
  const l = Math.sqrt(FOLLOWER.arm ** 2 - h * h);
  const p = padAt(k);
  return [p[0] - a[0] * h + o[0] * l, p[1] - a[1] * h + o[1] * l];
}
/** Middle of the pads when the valve is open by `lift`: on the circle round the pivot, `lift` further down the stem. */
export function padWhen(k: Kind, lift: number): P2 {
  const a = valveAxis(k);
  const o = outward(k);
  const h = VALVE[k].lift / 2 - lift;
  const l = Math.sqrt(FOLLOWER.arm ** 2 - h * h);
  const p = pivotAt(k);
  return [p[0] + a[0] * h - o[0] * l, p[1] + a[1] * h - o[1] * l];
}
/** Turn of the follower (rad) from shut, from d towards w. */
export function followerTurn(k: Kind, lift: number): number {
  const [p, a, b] = [pivotAt(k), padWhen(k, 0), padWhen(k, lift)];
  return Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(a[1] - p[1], a[0] - p[0]);
}

const wrap = (a: number, turn: number): number => a - turn * Math.round(a / turn);
/** Share of the full lift at a crank angle from the peak. */
const rise = (k: Kind, a: number): number => (Math.abs(a) < VALVE[k].half ? Math.cos(((a / VALVE[k].half) * Math.PI) / 2) ** 2.4 : 0);
/** Lift of a cylinder's valves with the crank at θ, mm. */
export const valveLift = (c: Cylinder, k: Kind, theta: number): number => VALVE[k].lift * rise(k, wrap(theta - c.fire - 2 * Math.PI - VALVE[k].peak, 4 * Math.PI));

/**
 * Which way the camshafts turn in their bank's frame (positive from d towards w; in the right bank that is against the
 * clock seen from the front). The intake cam turns against the crank, the exhaust cam, driven by it, with the crank.
 */
export const camSense = (side: Side, k: Kind): 1 | -1 => ((k === 'E' ? -1 : 1) * (side === 'R' ? 1 : -1)) as 1 | -1;
/**
 * Outline of a cam in the bank's frame, (d, w) round its shaft, as it stands when its valve is at full lift: exactly
 * the curve that moves the follower's upper pad by valveLift (the envelope of the pad in the cam's own frame).
 */
export function camOutline(side: Side, k: Kind, n = 120): P2[] {
  const c = camAt(k);
  const s = camSense(side, k);
  const centre = (i: number): P2 => {
    const crank = (4 * Math.PI * i) / n - 2 * Math.PI;
    const q = padWhen(k, VALVE[k].lift * rise(k, crank));
    // Back by the cam's own turn since full lift.
    const t = (-s * crank) / 2;
    const [x, y] = [q[0] - c[0], q[1] - c[1]];
    return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
  };
  const pts = Array.from({ length: n }, (_, i) => centre(i));
  return pts.map((p, i) => {
    const [a, b] = [pts[(i + n - 1) % n], pts[(i + 1) % n]];
    let nx = -(b[1] - a[1]);
    let ny = b[0] - a[0];
    const l = Math.hypot(nx, ny) || 1;
    // The normal towards the shaft.
    const inwards = nx * p[0] + ny * p[1] < 0 ? 1 : -1;
    nx = (nx / l) * inwards;
    ny = (ny / l) * inwards;
    return [p[0] + nx * FOLLOWER.pad, p[1] + ny * FOLLOWER.pad];
  });
}
/** Turn of a camshaft (rad, bank's frame, d towards w) from where the lobes of cylinder `c` stand at full lift. */
export const camTurn = (c: Cylinder, k: Kind, theta: number): number => (camSense(c.side, k) * (theta - c.fire - 2 * Math.PI - VALVE[k].peak)) / 2;

// --------------------------------------------------------------------------------------------------------------- gears

/** Middle of a camshaft, engine frame [y, z]. */
export const camPlace = (side: Side, k: Kind): P2 => bank(side, 0, ...camAt(k)).slice(1) as P2;
const t = TIMING;
export const CENTRE: P2 = [(t.m * (t.crank + t.centre)) / 2, 0];
/** The idler of a bank touches the small gear in the middle and the gear of the intake camshaft. */
export const idlerPlace = (side: Side): P2 => {
  const [y1, z1] = camPlace('R', 'I');
  const [y0, z0] = CENTRE;
  const r = (t.m * (t.small + t.idler)) / 2;
  const half = Math.hypot(y1 - y0, z1 - z0) / 2;
  const h = Math.sqrt(r * r - half * half);
  // Of the two places the lower one, further from the turbocharger.
  const [uy, uz] = [(y1 - y0) / (2 * half), (z1 - z0) / (2 * half)];
  return [(y0 + y1) / 2 - uz * h, ((z0 + z1) / 2 + uy * h) * (side === 'R' ? 1 : -1)];
};
/**
 * Front gears: one plane drives the electric machine (MACHINE_RATIO times the crank's speed), the next one the
 * pumps, each through an idler.
 */
export const FRONT = { m: 1.5, machine: { crank: 96, idler: 59, pinion: 20, x: [194, 208] as P2 }, pumps: { crank: 44, idler: 53, gear: 66, x: [212, 222] as P2 } };
export const MACHINE: P2 = [-16, -173.6];
export const PUMPS: P2 = [-28, 158];
/** The place at `ra` from a and `rb` from b; of the two the one higher up. */
const between = (a: P2, b: P2, ra: number, rb: number): P2 => {
  const [y, z] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(y, z);
  const s = (ra * ra - rb * rb + l * l) / (2 * l);
  const h = Math.sqrt(ra * ra - s * s) * Math.sign(z);
  return [a[0] + (y * s + z * h) / l, a[1] + (z * s - y * h) / l];
};
export const MACHINE_IDLER = between([0, 0], MACHINE, (1.5 * (96 + 59)) / 2, (1.5 * (59 + 20)) / 2);
export const PUMP_IDLER = between([0, 0], PUMPS, (1.5 * (44 + 53)) / 2, (1.5 * (53 + 66)) / 2);

/** The electric machine turns this many times faster than the crank [C: 60,000 min⁻¹ allowed]. */
export const MACHINE_RATIO = FRONT.machine.crank / FRONT.machine.pinion;
export const PUMP_RATIO = FRONT.pumps.crank / FRONT.pumps.gear;

// ------------------------------------------------------------------------------------------------------- turbocharger

/**
 * One compressor and one turbine on a shaft over the crank's line [P: compressor 100–110 across, turbine 90–100, at
 * most 175 mm between them, at most 150,000 min⁻¹, 4.8 bar absolute].
 */
export const TURBO = {
  y: 328,
  /** Radius at the rim, back plane of the wheel at its rim, and the scales that take the wheels of the turbocharger module there (radius, length). */
  compressor: { r: 52.5, x: -276, k: [1.75, 1.6] as P2 },
  turbine: { r: 47.5, x: -426, k: [47.5 / 27, 1.8] as P2 },
  main: 6,
  split: 6,
  blades: 10,
  maxRpm: 150000,
  bar: 4.8,
};
/** Exhaust pipes: outside radius and wall of a primary, of a bank's collector, of the tail pipe. */
export const PIPES = { primary: 19, collector: 25, tail: 46, wall: 1.6 };

const unit = (v: P3): P3 => v.map((c) => c / Math.hypot(...v)) as P3;
/** Where a wastegate leaves its collector, square to it, and which way: up, clear of the car's cover and wishbones. The valve opens that way. */
export const GATE: Record<Side, { at: P3; dir: P3 }> = { R: { at: [-352, 228, 164], dir: unit([0.1, 0.9, 0.43]) }, L: { at: [-360, 222, -176], dir: unit([0.25, 0.9, -0.35]) } };

/** Speeds, min⁻¹: the fuel limit levels off at 10,500 [P], the limiter is assumed. */
export const RPM = { idle: 4000, best: 10500, max: 12500 };
