/**
 * The heat of a front brake disc: braking again and again from a speed, and cooling in between.
 *
 * The wheel turns 10…40 times a second, so the ring is as warm all the way round; what differs is the radius (the pads
 * rub from 129 to 161 mm only) and the depth (the heat comes in at the faces). One half of the ring's section is divided
 * into rings of 1 × 0.5 mm; each step of time is solved at once (implicit, so it cannot run away) and what goes in, what
 * the air takes and what stays add up exactly.
 *
 *  - in: the braking power less the drag of the air and the tyres, the front brake's share of it, on two discs, less
 *    what the pads take (by how well each conducts and stores heat);
 *  - out: the air (Limpert's formula for solid discs), radiation, and the walls of the holes;
 *  - the holes themselves are left out of the metal, ring by ring.
 *
 * Assumed: properties of steel and pads (the same at every temperature), the air at the holes, no heat into the carrier.
 * Units inside: SI and °C; radii in mm at the interface.
 */
import { DISC_HALF, ROTOR } from './brakes';
import { bikeForces } from './forces';
import { F_TYRE } from './params';
import { CDA, C_ROLL, G, MASS, RHO } from './physics';
import { BRAKE } from './physicsMore';

/** The ring's steel (X20Cr13): W/(m·K), kg/m³, J/(kg·K), 1/K, how well it radiates; and the sintered pads. */
export const STEEL = { k: 26, rho: BRAKE.rho, cp: BRAKE.cp, alpha: 10.5e-6, E: 215000, nu: 0.3, emissivity: 0.6 };
export const PAD = { k: 15, rho: 5500, cp: 500 };
/** Air at about 60 °C: W/(m·K), m²/s. */
const AIR = { k: 0.028, nu: 1.9e-5 };
const SIGMA = 5.67e-8;

export interface Ride {
  /** Speed at the start and the end of each braking, km/h. */
  from: number;
  to: number;
  /** Deceleration, g. */
  g: number;
  stops: number;
  /** Between two brakings, s. */
  gap: number;
  /** °C. */
  air: number;
}

export interface Grid {
  /** Rings across the pads' path and layers from the middle of the disc to its face. */
  nr: number;
  nz: number;
  /** Middle radius of each ring, mm. */
  r: number[];
  /** Share of each ring that the holes take. */
  open: number[];
}

/** Area of a hole of radius R left of x (from its middle), and the length of its rim there: both sides together. */
const holeArea = (R: number, x: number): number => {
  const c = Math.min(R, Math.max(-R, x));
  return c * Math.sqrt(Math.max(0, R * R - c * c)) + R * R * Math.asin(c / R);
};
const holeRim = (R: number, x: number): number => 2 * R * Math.asin(Math.min(R, Math.max(-R, x)) / R);

export function grid(nr = 49, nz = 5): Grid & { rim: number[] } {
  const { rIn, rOut, hole, holes } = ROTOR;
  const dr = (rOut - rIn) / nr;
  const r = Array.from({ length: nr }, (_, i) => rIn + (i + 0.5) * dr);
  const between = (of: (R: number, x: number) => number, i: number): number =>
    holes.reduce((s, [at]) => s + of(hole, rIn + (i + 1) * dr - at) - of(hole, rIn + i * dr - at), 0);
  return { nr, nz, r, open: r.map((ri, i) => between(holeArea, i) / (2 * Math.PI * ri * dr)), rim: r.map((_, i) => between(holeRim, i)) };
}

/** Heat the air takes from a solid disc of diameter D at v m/s, W/(m²·K) (Limpert); never below still air. */
export function cooling(v: number): number {
  const D = (2 * ROTOR.rOut) / 1000;
  const Re = (v * D) / AIR.nu;
  return Math.max(8, (AIR.k / D) * Math.max(0.7 * Re ** 0.55, 0.04 * Re ** 0.8));
}

/** Share of the friction's heat that goes into the disc: the pads cover only a part of the path at a time. */
export const TO_DISC = (() => {
  const e = (m: { k: number; rho: number; cp: number }): number => Math.sqrt(m.k * m.rho * m.cp);
  return 1 / (1 + ((ROTOR.pad.half / Math.PI) * e(PAD)) / e(STEEL));
})();

/** Heat into one front disc (W) while braking at `g` from v m/s: the air and the tyres do a part of the braking. */
export function discPower(v: number, g: number): number {
  const { a, Bf, Br } = bikeForces(0, 0, g, 0, 100).brake;
  const brakes = Math.max(0, MASS * a - 0.5 * RHO * CDA * v * v - C_ROLL * MASS * G);
  return (brakes * v * (Bf / (Bf + Br)) * TO_DISC) / 2;
}

export interface DiscHeat {
  grid: Grid;
  ride: Ride;
  /** The moments kept (s), the bike's speed (km/h) and the heat going into one disc (W) then. */
  t: Float64Array;
  v: Float64Array;
  power: Float64Array;
  /** Temperature at the face and mean over the thickness, °C: moment by moment, ring by ring. */
  face: Float32Array;
  mean: Float32Array;
  /** Every layer of every ring, from the middle of the disc to its face. */
  layers: Float32Array;
  /** Heat into one disc and out of it since the start, J; and what its temperature says is in it. */
  into: Float64Array;
  out: Float64Array;
  held: Float64Array;
  /** When each braking starts and ends, s. */
  brakings: [number, number][];
  /** The hottest place on the face: moment (index) and temperature. */
  hottest: { i: number; T: number };
}

/** Speed (km/h) after `s` seconds of riding on from the end of a braking: steadily back to the start speed. */
const speedUp = (ride: Ride, s: number): number => ride.to + (ride.from - ride.to) * Math.min(1, s / ride.gap);

/** Works out the whole ride. `fine` divides every step of time further. */
export function solveDisc(ride: Ride, g: Grid & { rim: number[] } = grid(), fine = 1): DiscHeat {
  const { nr, nz } = g;
  const n = nr * nz;
  const dr = (ROTOR.rOut - ROTOR.rIn) / nr / 1000;
  const dz = DISC_HALF / nz / 1000;
  const r = g.r.map((v) => v / 1000);

  // The moments: short steps while braking and just after it, longer ones while cooling.
  const decel = bikeForces(0, 0, ride.g, 0, 100).brake.a;
  const braking = Math.max(0.1, (ride.from - ride.to) / 3.6 / decel);
  const t: number[] = [0];
  const v: number[] = [ride.from];
  const on: boolean[] = [true];
  const brakings: [number, number][] = [];
  for (let k = 0; k < ride.stops; k++) {
    const t0 = t[t.length - 1];
    const steps = Math.ceil(braking / 0.05) * fine;
    for (let i = 1; i <= steps; i++) (t.push(t0 + (braking * i) / steps), v.push(ride.from + ((ride.to - ride.from) * i) / steps), on.push(true));
    brakings.push([t0, t0 + braking]);
    const rest = k + 1 < ride.stops ? ride.gap : Math.max(ride.gap, 40);
    for (let s = 0; s < rest - 1e-9; ) {
      s = Math.min(rest, s + (s < 1 ? 0.05 : s < 4 ? 0.2 : 0.5) / fine);
      t.push(t0 + braking + s);
      v.push(speedUp(ride, s));
      on.push(false);
    }
  }

  // The metal: heat stored per kelvin, and what passes between neighbours per kelvin (one half of the ring).
  const solid = g.open.map((o) => 1 - o);
  const area = r.map((ri, i) => 2 * Math.PI * ri * dr * solid[i]);
  const C = Float64Array.from({ length: n }, (_, c) => STEEL.rho * STEEL.cp * area[Math.floor(c / nz)] * dz);
  const across = area.map((a) => (STEEL.k * a) / dz);
  const outwards = r.slice(1).map((ri, i) => (STEEL.k * 2 * Math.PI * (ri - dr / 2) * dz * (solid[i] + solid[i + 1])) / 2 / dr);
  // Where the pads rub: as much per area as the metal passes them fast.
  const { rIn, rOut } = ROTOR.pad;
  const rubbed = g.r.map((ri) => {
    const [a, b] = [ri - (dr * 1000) / 2, ri + (dr * 1000) / 2];
    return Math.max(0, Math.min(b, rOut) - Math.max(a, rIn)) / (b - a);
  });
  const share = area.map((a, i) => a * r[i] * rubbed[i]);
  const all = share.reduce((s, x) => s + x, 0);

  const T = new Float64Array(n).fill(ride.air);
  const N = t.length;
  const out: DiscHeat = {
    grid: g,
    ride,
    t: Float64Array.from(t),
    v: Float64Array.from(v),
    power: new Float64Array(N),
    face: new Float32Array(N * nr).fill(ride.air),
    mean: new Float32Array(N * nr).fill(ride.air),
    layers: new Float32Array(N * n).fill(ride.air),
    into: new Float64Array(N),
    out: new Float64Array(N),
    held: new Float64Array(N),
    brakings,
    hottest: { i: 0, T: ride.air },
  };
  out.power[0] = discPower(ride.from / 3.6, ride.g);
  const loss = new Float64Array(n);
  // Banded Cholesky, the layers of a ring next to each other: nz entries beside the diagonal.
  const w = nz + 1;
  const A = new Float64Array(n * w);
  const x = new Float64Array(n);
  for (let m = 1; m < N; m++) {
    const dt = t[m] - t[m - 1];
    const vm = (v[m] + v[m - 1]) / 2 / 3.6;
    const P = on[m] ? discPower(vm, ride.g) : 0;
    const h = cooling(vm);
    loss.fill(0);
    A.fill(0);
    for (let i = 0; i < nr; i++)
      for (let j = 0; j < nz; j++) {
        const c = i * nz + j;
        const abs = T[c] + 273.15;
        const air = ride.air + 273.15;
        const all4 = h + STEEL.emissivity * SIGMA * (abs * abs + air * air) * (abs + air);
        if (j === nz - 1) loss[c] += all4 * area[i];
        // The inner and outer rim, and the walls of the holes (deep and narrow: half as well).
        if (i === 0) loss[c] += all4 * 2 * Math.PI * (r[0] - dr / 2) * dz;
        if (i === nr - 1) loss[c] += all4 * 2 * Math.PI * (r[i] + dr / 2) * dz;
        loss[c] += (h / 2) * (g.rim[i] / 1000) * dz;
        let d = C[c] / dt + loss[c];
        if (j > 0) (d += across[i]), (A[c * w + 1] = -across[i]);
        if (j < nz - 1) d += across[i];
        if (i > 0) (d += outwards[i - 1]), (A[c * w + nz] -= outwards[i - 1]);
        if (i < nr - 1) d += outwards[i];
        A[c * w] = d;
        // (P is for the whole disc: half of it goes into this half.)
        x[c] = (C[c] / dt) * T[c] + loss[c] * ride.air + (j === nz - 1 ? (P / 2) * (share[i] / all) : 0);
      }
    solveBanded(A, x, n, nz);
    out.layers.set(x, m * n);
    let gone = 0;
    let held = 0;
    for (let c = 0; c < n; c++) {
      gone += loss[c] * (x[c] - ride.air);
      held += C[c] * (x[c] - ride.air);
      T[c] = x[c];
    }
    out.power[m] = P;
    out.into[m] = out.into[m - 1] + P * dt;
    out.out[m] = out.out[m - 1] + 2 * gone * dt;
    out.held[m] = 2 * held;
    for (let i = 0; i < nr; i++) {
      const top = i * nz + nz - 1;
      const q = ((P / 2) * (share[i] / all)) / area[i] - h * (T[top] - ride.air);
      const face = T[top] + (q * dz) / 2 / STEEL.k;
      let sum = 0;
      for (let j = 0; j < nz; j++) sum += T[i * nz + j];
      out.face[m * nr + i] = face;
      out.mean[m * nr + i] = sum / nz;
      if (face > out.hottest.T) out.hottest = { i: m, T: face };
    }
  }
  return out;
}

/** Solves A x = b in place: A symmetric, A[c·(b+1) + k] its entry (c, c−k). */
function solveBanded(A: Float64Array, x: Float64Array, n: number, b: number): void {
  const w = b + 1;
  for (let c = 0; c < n; c++) {
    for (let k = Math.min(b, c); k >= 0; k--) {
      const d = c - k;
      let s = A[c * w + k];
      for (let q = Math.max(0, c - b, d - b); q < d; q++) s -= A[c * w + c - q] * A[d * w + d - q];
      A[c * w + k] = k ? s / A[d * w] : Math.sqrt(s);
    }
    let s = x[c];
    for (let k = 1; k <= Math.min(b, c); k++) s -= A[c * w + k] * x[c - k];
    x[c] = s / A[c * w];
  }
  for (let c = n - 1; c >= 0; c--) {
    let s = x[c];
    for (let k = 1; k <= Math.min(b, n - 1 - c); k++) s -= A[(c + k) * w + k] * x[c + k];
    x[c] = s / A[c * w];
  }
}

/** Where the time `s` falls among the kept moments: between i and i + 1, `f` of the way. */
export function momentOf(d: DiscHeat, s: number): { i: number; f: number } {
  let [lo, hi] = [0, d.t.length - 1];
  const at = Math.min(d.t[hi], Math.max(0, s));
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (d.t[m] <= at) lo = m;
    else hi = m;
  }
  return { i: lo, f: (at - d.t[lo]) / (d.t[hi] - d.t[lo]) };
}
/** A row of a table kept moment by moment (`width` numbers each), at the time s. */
export function rowAt(d: DiscHeat, table: ArrayLike<number>, width: number, s: number): number[] {
  const { i, f } = momentOf(d, s);
  return Array.from({ length: width }, (_, k) => table[i * width + k] * (1 - f) + table[(i + 1) * width + k] * f);
}

/** How much hotter the face gets for a moment at the end of the pads, over the mean of a turn (K): a half space heated for a short time. */
export function flash(v: number, g: number): number {
  const { half, rIn, rOut } = ROTOR.pad;
  const under = (half * (rOut * rOut - rIn * rIn)) / 1e6;
  const q = discPower(v, g) / 2 / under;
  const time = (2 * half * (F_TYRE / 1000)) / v;
  return (2 * q * Math.sqrt(time / Math.PI)) / Math.sqrt(STEEL.k * STEEL.rho * STEEL.cp);
}

// ------------------------------------------------------------------ stresses of the heating

/** Yield strength of the ring at T °C, MPa (assumed: 600 when cold, falling as a tempered stainless steel's does). */
export function yieldAt(T: number): number {
  const table: [number, number][] = [[20, 600], [200, 545], [300, 510], [400, 455], [500, 360], [600, 230], [700, 130], [800, 70]];
  if (T <= table[0][0]) return table[0][1];
  for (let k = 1; k < table.length; k++) {
    const [[a, x], [b, y]] = [table[k - 1], table[k]];
    if (T <= b) return x + ((y - x) * (T - a)) / (b - a);
  }
  return table[table.length - 1][1];
}

/**
 * Stresses (MPa) in a free flat ring, whole (no holes), as warm as `T` ring by ring (°C, middles `r`): hoop and radial, the
 * exact solution; and how much its outer radius grows (mm) from `cold` °C.
 */
export function ringStress(r: number[], T: ArrayLike<number>, cold: number): { hoop: number[]; radial: number[]; growth: number } {
  const { E, alpha } = STEEL;
  const dr = r[1] - r[0];
  const a = r[0] - dr / 2;
  const b = r[r.length - 1] + dr / 2;
  const part = r.map((ri, i) => (T[i] - cold) * ri * dr);
  const all = part.reduce((s, x) => s + x, 0);
  let before = 0;
  const hoop: number[] = [];
  const radial: number[] = [];
  r.forEach((ri, i) => {
    // (Up to the middle of ring i.)
    const I = before + ((T[i] - cold) * (ri * ri - (ri - dr / 2) ** 2)) / 2;
    before += part[i];
    const k = all / (b * b - a * a);
    radial.push(E * alpha * (k * (1 - (a * a) / (ri * ri)) - I / (ri * ri)));
    hoop.push(E * alpha * (k * (1 + (a * a) / (ri * ri)) + I / (ri * ri) - (T[i] - cold)));
  });
  return { hoop, radial, growth: (2 * alpha * b * all) / (b * b - a * a) };
}
