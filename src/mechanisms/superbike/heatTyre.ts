/**
 * Heat of the tyres over a few laps: a strip of rubber from bead to bead, divided across and in depth, averaged over a
 * turn of the wheel. The contact with the road wanders over it as the bike leans; there the rubber slides a little and
 * is squeezed, and touches the cooler road; everywhere the wind cools it. Section and contact follow the model's tyres.
 */
import { C_ROLL, G as g, MASS, PEAK } from './physics';
import { FRONT_TYRE, REAR_TYRE, profile, type TyreSpec } from './tyres';

export const RUBBER = { k: 0.3, rho: 1150, cp: 1900 };
/** Thickness of the layers under the tread, from outside in (mm); the sidewalls are this much thinner. */
const LAYERS = [0.4, 0.6, 1, 1.5, 2, 2.5];
const SIDEWALL = 0.6;
export const K = LAYERS.length;
/** Cells from bead to bead (left to right). */
export const M = 56;
/** Seconds; every so many steps are kept. */
const STEP = 0.5;
const KEEP = 4;
/**
 * Assumed: how far the tyre slides – sideways in a corner (°), driving and braking (shares of the speed) – at the limit;
 * how much of the sliding heat stays in the rubber; how much of the patch really touches the grains of the road.
 */
export const SLIP = { corner: 3.2, drive: 0.055, brake: 0.032 };
const KEEPS = 0.6;
const TOUCHES = 0.4;
/** Where the squeezing (the rolling loss) warms the rubber: under the patch, over the whole tread, in the sidewalls. */
const SQUEEZED = { patch: 0.45, tread: 0.3, flanks: 0.25 };
const ROAD = { k: 1.2, rho: 2300, cp: 950 };
/** The most a race tyre holds sideways, in g; a bike that brakes, drives. */
const LIMIT_G = 1.4;
/** One corner after another, ten to a lap: brake, corner, drive out, straight – seconds; speeds (km/h) at full pace. */
export const TURN = { brake: 2.5, corner: 3.5, drive: 2, straight: 2 };
const TURN_TIME = TURN.brake + TURN.corner + TURN.drive + TURN.straight;
export const TURNS = 10;
export const LAP = TURNS * TURN_TIME;
const SPEED = { corner: 115, top: 250 };
/** Pressure in the cold tyres, filled at 20 °C (bar over the air outside, assumed). */
export const COLD = { front: 1.9, rear: 1.4 };

export interface TyreRide {
  /** Share of the grip that is used, 0…1; right-hand corners out of ten. */
  pace: number;
  right: number;
  laps: number;
  road: number;
  air: number;
  /** Temperature the tyres start with, °C. */
  start: number;
}

export interface Strip {
  spec: TyreSpec;
  /** Middles of the cells on the outside: radius and across (right +), mm; how long each is; which way the outside faces (° from straight down when upright). */
  r: Float64Array;
  z: Float64Array;
  ds: number;
  facing: Float64Array;
  /** Thickness against that of the tread, and whether it is tread. */
  thin: Float64Array;
  tread: boolean[];
  /** Width and length of the contact, mm. */
  patch: { w: number; l: number };
  /** Air inside, m³. */
  volume: number;
}
const strips = new Map<TyreSpec, Strip>();
export function strip(spec: TyreSpec): Strip {
  let s = strips.get(spec);
  if (s) return s;
  // (The profile goes from the right bead to the left one.)
  const pts = [...profile(spec).pts].reverse();
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const long = at[at.length - 1];
  const point = (d: number): [number, number] => {
    const i = Math.max(1, at.findIndex((v) => v >= d - 1e-9));
    const f = (d - at[i - 1]) / (at[i] - at[i - 1]);
    return [pts[i - 1].x + f * (pts[i].x - pts[i - 1].x), pts[i - 1].y + f * (pts[i].y - pts[i - 1].y)];
  };
  const ds = long / M;
  const [r, z, facing, thin] = [0, 1, 2, 3].map(() => new Float64Array(M));
  const h = spec.ro - spec.bead;
  for (let j = 0; j < M; j++) {
    [r[j], z[j]] = point((j + 0.5) * ds);
    const [a, b] = [point(Math.max(0, (j - 0.5) * ds)), point(Math.min(long, (j + 1.5) * ds))];
    facing[j] = (Math.atan2(-(b[0] - a[0]), b[1] - a[1]) * 180) / Math.PI;
    const up = (r[j] - spec.bead) / h;
    thin[j] = up > 0.72 ? 1 : up < 0.6 ? SIDEWALL : SIDEWALL + ((1 - SIDEWALL) * (up - 0.6)) / 0.12;
  }
  let area = 0;
  for (let j = 0; j < M; j++) area += (r[j] - spec.bead) * Math.abs(point((j + 1) * ds)[1] - point(j * ds)[1]);
  const wide = spec === REAR_TYRE;
  s = { spec, r, z, ds, facing, thin, tread: Array.from(r, (v) => (v - spec.bead) / h > 0.72), patch: wide ? { w: 62, l: 75 } : { w: 50, l: 80 }, volume: area * 0.85e-6 * 2 * Math.PI * ((spec.bead + 0.5 * h) / 1000) };
  strips.set(spec, s);
  return s;
}

/** How the contact lies over the strip when the bike leans (° to the right): shares that add up to 1. */
export function contact(s: Strip, lean: number): Float64Array {
  // Where the outside faces the road; never past the edge of the tread.
  let at = 0;
  let best = Infinity;
  for (let j = 0; j < M; j++) {
    if (!s.tread[j]) continue;
    const d = Math.abs(s.facing[j] - lean);
    if (d < best) [best, at] = [d, j];
  }
  // (Between two cells.)
  const next = s.facing[at] < lean ? at + 1 : at - 1;
  const f = next >= 0 && next < M && s.tread[next] ? Math.abs((lean - s.facing[at]) / (s.facing[next] - s.facing[at] || 1)) : 0;
  const mid = at + (next - at) * Math.min(0.5, f);
  const w = new Float64Array(M);
  let sum = 0;
  for (let j = 0; j < M; j++) {
    const d = ((j - mid) * s.ds) / (s.patch.w / 2);
    w[j] = Math.abs(d) < 1 ? 1 - d * d : 0;
    sum += w[j];
  }
  for (let j = 0; j < M; j++) w[j] /= sum;
  return w;
}

export interface Moment {
  /** km/h; ° to the right; what each tyre carries (N), its sliding power (W). */
  v: number;
  lean: number;
  load: [front: number, rear: number];
  slides: [front: number, rear: number];
}
/** Right-hand corners spread evenly over the ten. */
export const isRight = (turn: number, right: number): boolean => Math.floor(((turn + 1) * right) / TURNS) > Math.floor((turn * right) / TURNS);

/** What happens `t` seconds into the ride. */
export function moment(ride: TyreRide, t: number): Moment {
  const turn = Math.floor((t % LAP) / TURN_TIME + 1e-9);
  const s = (t % LAP) - turn * TURN_TIME;
  const side = isRight(turn, ride.right) ? 1 : -1;
  const p = ride.pace;
  const W = MASS * g;
  const slow = SPEED.corner * Math.sqrt(p);
  const top = slow + (SPEED.top - SPEED.corner) * p;
  const full = (Math.atan(LIMIT_G * p) * 180) / Math.PI;
  if (s < TURN.brake) {
    const f = s / TURN.brake;
    const v = top + (slow - top) * f;
    const F = W * Math.min(1.1 * p, 1);
    return { v, lean: side * full * Math.max(0, f - 0.7) * 2, load: [W * 0.88, W * 0.12], slides: [0.9 * F * (v / 3.6) * SLIP.brake * p, 0.1 * F * (v / 3.6) * SLIP.brake * p] };
  }
  if (s < TURN.brake + TURN.corner) {
    const N = W * Math.hypot(1, LIMIT_G * p);
    const F = W * LIMIT_G * p * (slow / 3.6) * Math.sin((SLIP.corner * p * Math.PI) / 180);
    return { v: slow, lean: side * full, load: [N * 0.48, N * 0.52], slides: [0.45 * F, 0.55 * F] };
  }
  const f = (s - TURN.brake - TURN.corner) / (TURN.drive + TURN.straight);
  const v = slow + (top - slow) * f;
  const out = Math.max(0, 1 - f * 2);
  const P = PEAK.p * p * (0.55 + 0.35 * f);
  return { v, lean: side * full * out, load: [W * 0.25, W * 0.75], slides: [0, P * SLIP.drive * p * (1 - 0.6 * f)] };
}

/** To the wind over a turning tyre (W/(m²·K)): a turbulent stream along it, partly behind forks and guards. */
export const windFilm = (v: number, ro: number): number => {
  const D = (2 * ro) / 1000;
  return 6 + 0.6 * ((0.037 * (((v / 3.6) * D) / 1.7e-5) ** 0.8 * 0.89 * 0.027) / D);
};
/** To the road (W/(m²·K), averaged over a turn): two bodies pressed together for as long as the patch lasts. */
export function roadFilm(v: number, s: Strip): number {
  const e = (m: { k: number; rho: number; cp: number }): number => Math.sqrt(m.k * m.rho * m.cp);
  const [a, b] = [e(RUBBER), e(ROAD)];
  const time = s.patch.l / 1000 / Math.max(1, v / 3.6);
  return ((TOUCHES * 2) / Math.sqrt(Math.PI * time)) * ((a * b) / (a + b)) * (s.patch.l / (2 * Math.PI * s.spec.ro));
}
const INSIDE = 25;
/** The rim: J/K, and W/K to the wind. */
const RIM = { C: 3200, G: 14 };

export interface TyreHeat {
  ride: TyreRide;
  t: Float64Array;
  /** Per moment: front strip (M × K, the outer layer first in each cell), rear strip. */
  T: Float32Array;
  /** Air inside, °C: front, rear. */
  inside: [Float64Array, Float64Array];
  /** Sums from the start for the rear tyre, J: sliding, squeezing, to the wind, to the road; and what it holds more than at the start. */
  sums: { slides: Float64Array; rolls: Float64Array; wind: Float64Array; road: Float64Array; held: Float64Array };
}
export const WIDTH = 2 * M * K;

export function tyreHeat(ride: TyreRide, step = STEP): TyreHeat {
  const keep = Math.round((KEEP * STEP) / step);
  const N = Math.round((ride.laps * LAP) / step);
  const rows = Math.floor(N / keep) + 1;
  const zeros = (): Float64Array => new Float64Array(rows);
  const d: TyreHeat = { ride, t: zeros(), T: new Float32Array(rows * WIDTH), inside: [zeros(), zeros()], sums: { slides: zeros(), rolls: zeros(), wind: zeros(), road: zeros(), held: zeros() } };
  const tyres = [FRONT_TYRE, REAR_TYRE].map(strip);
  const T = new Float64Array(WIDTH).fill(ride.start);
  const air = [ride.start, ride.start];
  const rim = [ride.start, ride.start];
  const sum = { slides: 0, rolls: 0, wind: 0, road: 0 };
  const [up, rhs, side] = [new Float64Array(K), new Float64Array(K), new Float64Array(M * K)];
  const capacity = (s: Strip, j: number, k: number): number => RUBBER.rho * RUBBER.cp * 2 * Math.PI * s.r[j] * s.ds * LAYERS[k] * s.thin[j] * 1e-9;
  // Each cell's part of what warms the tread and the sidewalls evenly.
  const even = tyres.map((s) => {
    const all = (of: boolean): number => s.tread.reduce((q, on, j) => q + (on === of ? s.r[j] * s.thin[j] : 0), 0);
    const [tread, flanks] = [all(true), all(false)];
    return s.tread.map((on, j) => (s.r[j] * s.thin[j] * (on ? SQUEEZED.tread / tread : SQUEEZED.flanks / flanks)));
  });
  const deep = LAYERS.reduce((a, b) => a + b, 0);
  const note = (i: number, time: number): void => {
    d.t[i] = time;
    d.T.set(T, i * WIDTH);
    let held = 0;
    for (let j = 0; j < M; j++) for (let k = 0; k < K; k++) held += capacity(tyres[1], j, k) * (T[M * K + j * K + k] - ride.start);
    d.sums.held[i] = held;
    for (const w of ['slides', 'rolls', 'wind', 'road'] as const) d.sums[w][i] = sum[w];
    d.inside[0][i] = air[0];
    d.inside[1][i] = air[1];
  };
  note(0, 0);
  for (let q = 0; q < N; q++) {
    const now = moment(ride, (q + 0.5) * step);
    tyres.forEach((s, w) => {
      const o = w * M * K;
      const share = contact(s, now.lean);
      const slides = now.slides[w] * KEEPS;
      const rolls = C_ROLL * now.load[w] * (now.v / 3.6);
      const wind = windFilm(now.v, s.spec.ro);
      const road = roadFilm(now.v, s);
      const most = share.reduce((a, b) => Math.max(a, b), 0);
      // Across the strip (slow, so from the old temperatures).
      side.fill(0);
      for (let j = 0; j < M - 1; j++)
        for (let k = 0; k < K; k++) {
          const G = (RUBBER.k * 2 * Math.PI * ((s.r[j] + s.r[j + 1]) / 2) * LAYERS[k] * Math.min(s.thin[j], s.thin[j + 1]) * 1e-3) / s.ds;
          const flow = G * (T[o + (j + 1) * K + k] - T[o + j * K + k]);
          side[j * K + k] += flow;
          side[(j + 1) * K + k] -= flow;
        }
      let toAir = 0;
      for (let j = 0; j < M; j++) {
        const A = 2 * Math.PI * s.r[j] * s.ds * 1e-6;
        const [Gw, Gr] = [wind * A, share[j] > 0 ? road * A * (share[j] / most) : 0];
        const bulk = rolls * (SQUEEZED.patch * share[j] + even[w][j]);
        const Gi = INSIDE * A;
        let G0 = 0;
        for (let k = 0; k < K; k++) {
          const C = capacity(s, j, k) / step;
          const G = k === K - 1 ? 0 : (RUBBER.k * A) / (((LAYERS[k] + LAYERS[k + 1]) / 2) * s.thin[j] * 1e-3);
          const skin = k === 0 ? Gw + Gr : 0;
          const inner = k === K - 1 ? Gi : 0;
          // (Half of the sliding heat arises in the outermost layer, half in the next.)
          const heat = side[j * K + k] + (k < 2 ? (slides * share[j]) / 2 : 0) + (bulk * LAYERS[k]) / deep;
          const pivot = C + G0 + G + skin + inner - (k ? G0 * up[k - 1] : 0);
          up[k] = G / pivot;
          rhs[k] = (C * T[o + j * K + k] + heat + (k === 0 ? Gw * ride.air + Gr * ride.road : 0) + inner * air[w] + (k ? G0 * rhs[k - 1] : 0)) / pivot;
          G0 = G;
        }
        for (let k = K - 1; k >= 0; k--) T[o + j * K + k] = rhs[k] + (k < K - 1 ? up[k] * T[o + j * K + k + 1] : 0);
        toAir += Gi * (T[o + j * K + K - 1] - air[w]);
        if (w === 1) {
          sum.wind += step * (Gw * (T[o + j * K] - ride.air) + Gi * (T[o + j * K + K - 1] - air[w]));
          sum.road += step * Gr * (T[o + j * K] - ride.road);
        }
      }
      if (w === 1) {
        sum.slides += step * slides;
        sum.rolls += step * rolls;
      }
      // The air inside follows at once what the rubber and the rim give it; the rim is slow.
      const all = INSIDE * 2 * Math.PI * s.ds * 1e-6 * s.r.reduce((a, b) => a + b, 0);
      const Grim = INSIDE * 0.3;
      const mix = (toAir + all * air[w] + Grim * rim[w]) / (all + Grim);
      air[w] += (mix - air[w]) * Math.min(1, step / 8);
      rim[w] += (step / RIM.C) * (Grim * (air[w] - rim[w]) - RIM.G * (rim[w] - ride.air));
    });
    if ((q + 1) % keep === 0) note((q + 1) / keep, (q + 1) * step);
  }
  return d;
}

/** Pressure over the air outside (bar) of a tyre filled cold at 20 °C, now that the air inside is at T. */
export const pressure = (cold: number, T: number): number => ((cold + 1.013) * (T + 273.15)) / 293.15 - 1.013;
/** Mean through the thickness (what a needle in the rubber shows), °C. */
export function bulkAt(row: ArrayLike<number>, wheel: 0 | 1, j: number): number {
  let sum = 0;
  let thick = 0;
  for (let k = 0; k < K; k++) {
    sum += row[(wheel * M + j) * K + k] * LAYERS[k];
    thick += LAYERS[k];
  }
  return sum / thick;
}
/** Depths (mm) under the tread where one layer ends and the next begins. */
export const EDGES = [0, ...LAYERS.map((_, k) => LAYERS.slice(0, k + 1).reduce((a, b) => a + b, 0))];
