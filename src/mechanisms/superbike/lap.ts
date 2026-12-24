/**
 * One lap of a made-up track, worked out the way race teams first compare set-ups: the bike is always at some limit.
 * In a corner that is the grip of the tyres (or how far the bike can lean), out of it the rear tyre, the front wheel
 * that lifts or the engine, before the next one the brakes. The highest speed is found at every four metres of the road,
 * then once forwards (as fast as it can speed up) and once backwards (as late as it can brake). Drag, rolling, mass,
 * torque and ratios are those of physics.ts. The rider is part of the mass; the suspension is taken as always settled.
 */
import { GEARS } from './gearbox';
import { I_PRIMARY, WHEELBASE, Z_F, Z_R } from './params';
import { B_CG, CDA, C_ROLL, ETA, G, H_CG, J_WHEEL_BOTH, MASS, N_MIN, N_RED, RHO, R_DYN, gearRatio, leanBike, torque } from './physics';

// ------------------------------------------------------------------ the track

/** The line the bike rides: corners [east, north, radius] in metres, joined by straights. Clockwise. */
const CORNERS: [number, number, number][] = [
  [560, 0, 42],
  [500, -190, 60],
  [760, -300, 95],
  [720, -640, 32],
  [350, -430, 85],
  [190, -660, 70],
  [-190, -560, 140],
  [-330, -300, 60],
  [-640, -420, 38],
  [-760, -40, 110],
  [-560, 0, 260],
];
/** The start line is this far before the first corner's point, m. */
const START = 420;
/** Metres over which the bike is leaned over (the bend begins that softly). */
const EASE = 36;
const STEP = 4;

export interface Track {
  /** Points round the lap, one every `ds` metres from the start line. */
  n: number;
  ds: number;
  length: number;
  x: Float64Array;
  y: Float64Array;
  /** Which way the road goes there (rad, from east towards north, unwrapped). */
  heading: Float64Array;
  /** 1/m, + to the right. */
  bend: Float64Array;
  /** Every corner: the number of the point in its middle, which way, its radius and how far it reaches from there (m). */
  corners: { at: number; right: boolean; r: number; half: number }[];
}

type Piece = { length: number; from: [number, number]; heading: number; r: number; turn: number; corner: number };

function pieces(): Piece[] {
  const n = CORNERS.length;
  const c = CORNERS.map(([x, y, r], i) => {
    const [a, b] = [CORNERS[(i + n - 1) % n], CORNERS[(i + 1) % n]];
    const into = Math.atan2(y - a[1], x - a[0]);
    const out = Math.atan2(b[1] - y, b[0] - x);
    let turn = out - into;
    turn -= 2 * Math.PI * Math.round(turn / (2 * Math.PI));
    return { x, y, r, into, turn, cut: r * Math.tan(Math.abs(turn) / 2) };
  });
  const list: Piece[] = [];
  c.forEach((q, i) => {
    const prev = c[(i + n - 1) % n];
    const long = Math.hypot(q.x - prev.x, q.y - prev.y) - q.cut - prev.cut;
    const at = (d: number): [number, number] => [q.x - d * Math.cos(q.into), q.y - d * Math.sin(q.into)];
    list.push({ length: long, from: at(q.cut + long), heading: q.into, r: 0, turn: 0, corner: -1 });
    list.push({ length: q.r * Math.abs(q.turn), from: at(q.cut), heading: q.into, r: q.r, turn: q.turn, corner: i });
  });
  return list;
}

export function makeTrack(step = STEP): Track {
  const list = pieces();
  const length = list.reduce((sum, p) => sum + p.length, 0);
  const n = Math.round(length / step);
  const ds = length / n;
  const [x, y, heading] = [0, 1, 2].map(() => new Float64Array(n));
  const corners: Track['corners'] = [];
  // From the start line: that far before the end of the first straight.
  const offset = list[0].length - START + CORNERS[0][2];
  let turned = 0;
  let before = list[0].heading;
  let i = 0;
  let from = 0;
  const lap = [...list, { ...list[0] }];
  for (const p of lap) {
    turned += Math.atan2(Math.sin(p.heading - before), Math.cos(p.heading - before));
    const begin = turned;
    if (p.corner >= 0) corners.push({ at: (from + p.length / 2 - offset) / ds, right: p.turn < 0, r: p.r, half: p.length / 2 + EASE / 3 });
    for (; i < n && offset + i * ds < from + p.length; i++) {
      const d = offset + i * ds - from;
      if (d < 0) continue;
      const a = p.r ? (d / p.r) * Math.sign(p.turn) : 0;
      heading[i] = list[0].heading + begin + a;
      if (p.r) {
        const side = p.heading + (Math.sign(p.turn) * Math.PI) / 2;
        const [cx, cy] = [p.from[0] + p.r * Math.cos(side), p.from[1] + p.r * Math.sin(side)];
        x[i] = cx - p.r * Math.cos(side + a);
        y[i] = cy - p.r * Math.sin(side + a);
      } else {
        x[i] = p.from[0] + d * Math.cos(p.heading);
        y[i] = p.from[1] + d * Math.sin(p.heading);
      }
    }
    from += p.length;
    before = p.heading;
  }
  // The bend comes on over some metres: the mean over a window, twice.
  const w = Math.max(0, Math.round(EASE / 2 / ds / 2));
  const round = 2 * Math.PI * Math.round((heading[n - 1] - heading[0]) / (2 * Math.PI));
  let bend = heading.map((_, j) => -(heading[(j + 1) % n] + (j === n - 1 ? round : 0) - heading[(j + n - 1) % n] + (j ? 0 : round)) / (2 * ds));
  for (let time = 0; time < 2; time++) {
    const next = new Float64Array(n);
    for (let j = 0; j < n; j++) {
      let sum = 0;
      for (let q = -w; q <= w; q++) sum += bend[(j + q + n) % n];
      next[j] = sum / (2 * w + 1);
    }
    bend = next;
  }
  return { n, ds, length, x, y, heading, bend, corners };
}
export const TRACK = makeTrack();

// ------------------------------------------------------------------ what the bike can do

export interface Setup {
  /** Coefficient of friction of the tyres on the road, and the share of it that the rider uses. */
  grip: number;
  rider: number;
  /** Bike with rider, kg. */
  mass: number;
  /** Share of the engine's torque. */
  power: number;
  /** Teeth of the rear sprocket. */
  teeth: number;
  /** Drag area c·A, m². */
  cda: number;
}
/** Grip of race tyres on a dry road (assumed, as in heatTyre.ts), of road tyres, of rain tyres on a wet one. */
export const GRIP = { race: 1.4, road: 1.1, wet: 0.75 };
/** The lean at which the model's footrests come to the road with the suspension pushed in (measured on the model), rad. */
export const LEAN_MAX = (63 * Math.PI) / 180;

/** What holds the bike back. */
export type Limit = 'engine' | 'wheelie' | 'rear' | 'corner' | 'lean' | 'brakes' | 'stoppie';

const H = H_CG / 1000;
const BASE = WHEELBASE / 1000;
/** Shares of the weight on the wheels at rest. */
const FRONT = B_CG / WHEELBASE;

/** The gear that pulls most at v (m/s), its pull at the tyre (N) and the engine speed. */
export function pull(s: Setup, v: number): { gear: number; force: number; rpm: number } {
  let best = { gear: 0, force: 0, rpm: 0 };
  for (let k = 0; k < GEARS.length; k++) {
    const i = I_PRIMARY * gearRatio(k) * (s.teeth / Z_F);
    const rpm = (v / (2 * Math.PI * R_DYN)) * 60 * i;
    if (rpm > N_RED) continue;
    // (Slower than the engine can turn: the clutch slips.)
    const force = (torque(Math.max(N_MIN, rpm)) * s.power * i * ETA) / R_DYN;
    if (force > best.force) best = { gear: k + 1, force, rpm: Math.max(N_MIN, rpm) };
  }
  return best;
}
/** Engine speeds a quick rider likes to stay between when the engine has more than enough (min⁻¹). */
const LIKES = { from: 7000, best: 10500 };
/**
 * The gear at every point: one that gives the force needed there without passing the limiter, with as few changes as
 * possible. (Where the engine is the limit that is the gear that pulls most.) Found from the end: what the rest costs.
 */
function gears(s: Setup, v: Float64Array, force: Float64Array): Uint8Array {
  const n = v.length;
  const count = GEARS.length;
  const cost = (i: number, k: number): number => {
    const ratio = I_PRIMARY * gearRatio(k) * (s.teeth / Z_F);
    const rpm = (v[i] / (2 * Math.PI * R_DYN)) * 60 * ratio;
    if (rpm > N_RED * 1.001) return 1e6;
    const gives = (torque(Math.max(N_MIN, rpm)) * s.power * ratio * ETA) / R_DYN;
    const short = force[i] > 0 ? Math.max(0, force[i] / gives - 1.01) : 0;
    return 200 * short + (rpm < LIKES.from ? (LIKES.from - rpm) / 2000 : 0) + 0.02 * ((rpm - LIKES.best) / 3500) ** 2;
  };
  let rest = new Float64Array(count);
  const next = new Uint8Array(n * count);
  // (Twice round: the lap has no end.)
  for (let q = 2 * n - 1; q >= 0; q--) {
    const i = q % n;
    const here = new Float64Array(count);
    for (let k = 0; k < count; k++) {
      let best = Infinity;
      for (let j = Math.max(0, k - 1); j <= Math.min(count - 1, k + 1); j++) {
        const c = rest[j] + (j === k ? 0 : 1);
        if (c < best) [best, next[i * count + k]] = [c, j];
      }
      here[k] = best + cost(i, k);
    }
    rest = here;
  }
  const out = new Uint8Array(n);
  let k = rest.reduce((b, c, j) => (c < rest[b] ? j : b), 0);
  for (let q = 0; q < 2 * n; q++) {
    out[q % n] = k + 1;
    k = next[(q % n) * count + k];
  }
  return out;
}

/** The rev limiter in top gear, m/s. */
export const vLimiter = (s: Setup): number => ((N_RED / 60) * 2 * Math.PI * R_DYN) / (I_PRIMARY * gearRatio(GEARS.length - 1) * (s.teeth / Z_F));

export const drag = (s: Setup, v: number): number => 0.5 * RHO * s.cda * v * v;
export const rolling = (s: Setup): number => C_ROLL * s.mass * G;
/** The mass that is sped up: the wheels are also spun up. */
export const inertia = (s: Setup): number => s.mass + J_WHEEL_BOTH / R_DYN ** 2;

/**
 * Can the tyres do that: a force F along the road (+ driving, − braking, N) while cornering with `side` (m/s²)? The load
 * goes over to one wheel by F·h/L (h lower when leaned); each tyre holds μ times its load in all directions together.
 */
function holds(s: Setup, F: number, side: number, lean: number): boolean {
  const W = s.mass * G;
  const shift = (F * H * Math.cos(lean)) / BASE;
  const [Nf, Nr] = [W * FRONT - shift, W * (1 - FRONT) + shift];
  if (Nf < 0 || Nr < 0) return false;
  const mu = s.grip * s.rider;
  const across = s.mass * side;
  const [Sf, Sr] = [across * FRONT, across * (1 - FRONT)];
  const [left, right] = [(mu * Nf) ** 2 - Sf * Sf, (mu * Nr) ** 2 - Sr * Sr];
  if (left < 0 || right < 0) return false;
  return F >= 0 ? F <= Math.sqrt(right) : -F <= Math.sqrt(left) + Math.sqrt(right);
}
function most(s: Setup, sign: 1 | -1, side: number, lean: number): number {
  let [lo, hi] = [0, 3 * s.mass * G];
  for (let i = 0; i < 26; i++) {
    const m = (lo + hi) / 2;
    if (holds(s, sign * m, side, lean)) lo = m;
    else hi = m;
  }
  return lo;
}

/** The most the bike can speed up at v on a bend (m/s²), and what stops it from doing more. */
export function speedUp(s: Setup, v: number, bend: number): { a: number; force: number; limit: Limit; gear: number; rpm: number } {
  const side = v * v * Math.abs(bend);
  const lean = Math.atan(side / G);
  const p = pull(s, v);
  let force = p.force;
  let limit: Limit = 'engine';
  if (!holds(s, force, side, lean)) {
    force = most(s, 1, side, lean);
    // (Just above it: does the front wheel lift or the rear tyre slide?)
    const lifts = (s.mass * G * FRONT * BASE) / (H * Math.cos(lean));
    limit = force > 0.985 * lifts ? 'wheelie' : 'rear';
  }
  return { a: (force - drag(s, v) - rolling(s)) / inertia(s), force, limit, gear: p.gear, rpm: p.rpm };
}
/** The most it can slow down (m/s², positive). */
export function slowDown(s: Setup, v: number, bend: number): { a: number; force: number; limit: Limit } {
  const side = v * v * Math.abs(bend);
  const lean = Math.atan(side / G);
  const force = most(s, -1, side, lean);
  const lifts = (s.mass * G * (1 - FRONT) * BASE) / (H * Math.cos(lean));
  return { a: (force + drag(s, v) + rolling(s)) / inertia(s), force, limit: force > 0.985 * lifts ? 'stoppie' : 'brakes' };
}
/** The highest speed through a bend (m/s), and whether the lean or the grip sets it. */
export function cornerSpeed(s: Setup, bend: number): { v: number; limit: Limit } {
  const k = Math.abs(bend);
  const top = vLimiter(s);
  if (k < 1e-6) return { v: top, limit: 'engine' };
  const grip = Math.sqrt((s.grip * s.rider * G) / k);
  let v = Math.min(grip, top);
  let limit: Limit = grip < top ? 'corner' : 'engine';
  if (leanBike(v, 1 / k) > LEAN_MAX) {
    let [lo, hi] = [0, v];
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      if (leanBike(m, 1 / k) > LEAN_MAX) hi = m;
      else lo = m;
    }
    [v, limit] = [lo, 'lean'];
  }
  return { v, limit };
}

// ------------------------------------------------------------------ the lap

export interface Lap {
  track: Track;
  setup: Setup;
  /** For every point: speed (m/s), time from the start line (s; one more, the lap time). */
  v: Float64Array;
  t: Float64Array;
  /** From this point to the next: acceleration (m/s²), force of the tyres along the road (N), what limits it. */
  a: Float64Array;
  force: Float64Array;
  limit: Limit[];
  /** Lean of the bike (rad, + to the right), gear, engine speed. */
  lean: Float64Array;
  gear: Uint8Array;
  rpm: Float64Array;
  time: number;
}

export function lap(setup: Setup, track: Track = TRACK): Lap {
  const { n, ds, bend } = track;
  const cap = Array.from(bend, (k) => cornerSpeed(setup, k));
  const v = Float64Array.from(cap, (c) => c.v);
  const from = v.reduce((best, q, i) => (q < v[best] ? i : best), 0);
  // One step of the way with the acceleration in its middle.
  const go = (i: number, j: number, rate: (v: number, k: number) => number): number => {
    const k = (bend[i] + bend[j]) / 2;
    const half = Math.sqrt(Math.max(1, v[i] ** 2 + rate(v[i], bend[i]) * ds));
    return Math.sqrt(Math.max(1, v[i] ** 2 + 2 * rate(Math.min(half, cap[i].v, cap[j].v * 1.02), k) * ds));
  };
  for (let q = 0; q < n; q++) {
    const [i, j] = [(from + q) % n, (from + q + 1) % n];
    v[j] = Math.min(v[j], go(i, j, (s, k) => speedUp(setup, s, k).a));
  }
  for (let q = 0; q < n; q++) {
    const [i, j] = [(from - q + n) % n, (from - q - 1 + n) % n];
    v[j] = Math.min(v[j], go(i, j, (s, k) => slowDown(setup, s, k).a));
  }
  const t = new Float64Array(n + 1);
  const [a, force, lean, rpm] = [0, 1, 2, 3].map(() => new Float64Array(n));
  const limit: Limit[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    t[i + 1] = t[i] + (2 * ds) / (v[i] + v[j]);
    a[i] = (v[j] ** 2 - v[i] ** 2) / (2 * ds);
    const mid = (v[i] + v[j]) / 2;
    force[i] = a[i] * inertia(setup) + drag(setup, mid) + rolling(setup);
    lean[i] = Math.abs(bend[i]) < 1e-6 ? 0 : Math.sign(bend[i]) * leanBike(v[i], 1 / Math.abs(bend[i]));
    // At the limit of the corner, on the brakes, or speeding up.
    const at = cap[v[i] / cap[i].v > v[j] / cap[j].v ? i : j];
    const near = Math.max(v[i] / cap[i].v, v[j] / cap[j].v) > 0.995;
    limit.push(near ? at.limit : force[i] < -50 ? slowDown(setup, mid, bend[i]).limit : speedUp(setup, mid, bend[i]).limit);
  }
  const gear = gears(setup, v, force);
  for (let i = 0; i < n; i++) rpm[i] = Math.min(N_RED, Math.max(N_MIN, (v[i] / (2 * Math.PI * R_DYN)) * 60 * I_PRIMARY * gearRatio(gear[i] - 1) * (setup.teeth / Z_F)));
  return { track, setup, v, t, a, force, limit, lean, gear, rpm, time: t[n] };
}

/** Where the bike is at a moment: the point before it and the share of the way to the next one. */
export function placeAt(l: Lap, time: number): { i: number; f: number; s: number } {
  const { n, ds } = l.track;
  const at = Math.min(Math.max(time, 0), l.time - 1e-9);
  let [lo, hi] = [0, n];
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (l.t[m] <= at) lo = m;
    else hi = m;
  }
  // (Evenly speeding up between two points.)
  const dt = at - l.t[lo];
  const s = Math.min(ds, Math.max(0, l.v[lo] * dt + (l.a[lo] * dt * dt) / 2));
  return { i: lo, f: s / ds, s: lo * ds + s };
}
export const between = (row: ArrayLike<number>, n: number, i: number, f: number): number => row[i] + f * (row[(i + 1) % n] - row[i]);

/** Time gained (−) or lost (+) against another lap of the same track, at every point (s; the last one at the line). */
export const gap = (l: Lap, other: Lap): Float64Array => l.t.map((t, i) => t - other.t[i]);

/** The energy of the lap (J): from the engine at the tyre, to the air, to the rolling of the tyres, into the brakes. */
export function energy(l: Lap): { engine: number; air: number; rolling: number; brakes: number } {
  const { n, ds } = l.track;
  const sum = { engine: 0, air: 0, rolling: 0, brakes: 0 };
  for (let i = 0; i < n; i++) {
    const mid = (l.v[i] + l.v[(i + 1) % n]) / 2;
    sum.air += drag(l.setup, mid) * ds;
    sum.rolling += rolling(l.setup) * ds;
    if (l.force[i] > 0) sum.engine += l.force[i] * ds;
    else sum.brakes -= l.force[i] * ds;
  }
  return sum;
}
/** Petrol for the lap (l): 30 % of its heat becomes work at the crank (assumed). */
export const petrol = (l: Lap): number => energy(l).engine / ETA / 0.3 / 43e6 / 0.745;

export const STANDARD: Setup = { grip: GRIP.race, rider: 0.9, mass: MASS, power: 1, teeth: Z_R, cda: CDA };
