/**
 * Heat along the exhaust: the gas of each cylinder runs through its pipe and heats the wall, the wall gives the heat to
 * the wind and radiates it. Pipes are divided along their length (the wall is thin: one temperature through it), the
 * two silencers also from the inside out: perforated core, packing, sleeve. The centre lines are the model's own.
 */
import * as THREE from 'three';
import { gasCycle } from './heatGas';
import { EASY } from './heatPistonCase';
import { COLLECTOR_LEN, COLLECTOR_ON, DIR, FRONT, FRONT_A, FRONT_B, FRONT_PIPE, LEN, PIPE, RISER, SIDE, header } from './silencer';

interface Wall {
  k: number;
  rho: number;
  cp: number;
  /** How well it radiates, 0…1; thickness, mm. */
  eps: number;
  t: number;
}
export const STEEL: Wall = { k: 22, rho: 7900, cp: 550, eps: 0.5, t: 1 };
export const TITANIUM: Wall = { k: 14, rho: 4500, cp: 600, eps: 0.4, t: 1 };
export const CARBON: Wall = { k: 1, rho: 1550, cp: 1000, eps: 0.85, t: 1.5 };
/** Packing of the silencers (glass and steel wool): thickness round the core over most of the length, mm. */
export const PACKING = { k: 0.11, rho: 110, cp: 800, t: 17, layers: 8 };
/** The perforated core: radius, and its wall, mm. */
const CORE = { r: 25, t: 0.8 };
/** Gold (steel) in front of here, titanium behind (silencer.ts). */
export const TITANIUM_FROM = 335;
/** Cells along the pipes, about this long, mm; steps, s; every so many are kept. */
const CELL = 10;
const STEP = 0.25;
const KEEP = 4;
/** Idling: engine speed and how full the cylinders are. */
export const IDLE = { n: 1500, load: 0.15 };
/** How much of the wind reaches the pipes: behind the front wheel and the radiators, under the engine, at the back of it, under the tail. */
const WIND = { front: 0.35, under: 0.45, rear: 0.2, tail: 0.5 };

export type Name = 'A' | 'B' | 'one' | 'upper' | 'lower';
export interface Branch {
  name: Name;
  n: number;
  /** Middles of the cells, mm; from the valve's side to the silencer's. */
  at: THREE.Vector3[];
  ds: number;
  r: Float64Array;
  wall: Wall[];
  wind: Float64Array;
}
/** The silencers' cells along the axis: 0 at the inlet cone. */
export const SILENCER = { n: 30, ds: LEN / 30 };
export const coneEnds = 62;

let kept: { pipes: Record<Name, Branch>; joins: number } | null = null;
/** The pipes, and the cell of the lower header where the riser from the front cylinders joins. */
export function pipes(): { pipes: Record<Name, Branch>; joins: number } {
  if (kept) return kept;
  const make = (name: Name, curve: THREE.CatmullRomCurve3, r: (p: THREE.Vector3, s: number) => number, wind: (p: THREE.Vector3) => number): Branch => {
    const len = curve.getLength();
    const n = Math.round(len / CELL);
    const at = Array.from({ length: n }, (_, i) => curve.getPointAt((i + 0.5) / n));
    const ds = len / n;
    return { name, n, at, ds, r: Float64Array.from(at, (p, i) => r(p, (i + 0.5) * ds)), wall: at.map((p) => (p.x < TITANIUM_FROM ? TITANIUM : STEEL)), wind: Float64Array.from(at, wind) };
  };
  const through = (pts: THREE.Vector3[]): THREE.CatmullRomCurve3 => new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  // The first centimetres, seated in the heads, are the model's own (measured).
  const A = through([new THREE.Vector3(1036, 530, 26.5), new THREE.Vector3(1046, 505, 24), ...FRONT_A]);
  const B = through([new THREE.Vector3(1033, 530, -39), new THREE.Vector3(1040, 505, -43), ...FRONT_B]);
  const upper = through([new THREE.Vector3(650, 563, 66), ...header(-1).points]);
  const lower = through([new THREE.Vector3(650, 563, -4), ...header(1).points]);
  const under = (p: THREE.Vector3): number => (p.x > 960 ? WIND.front : p.x > 560 ? WIND.under : WIND.rear);
  const back = (p: THREE.Vector3): number => (p.x > 300 ? WIND.rear : WIND.tail);
  const all: Record<Name, Branch> = {
    A: make('A', A, () => FRONT_PIPE, () => WIND.front),
    B: make('B', B, () => FRONT_PIPE, () => WIND.front),
    // (The collector closes from an oval round both pipes.)
    one: make('one', through(COLLECTOR_ON), (p, s) => (s < COLLECTOR_LEN ? FRONT_PIPE + 9 * (1 - s / COLLECTOR_LEN) : p.y > 235 && p.x < 600 ? RISER : FRONT_PIPE), under),
    upper: make('upper', upper, () => PIPE, back),
    lower: make('lower', lower, () => PIPE, back),
  };
  const end = COLLECTOR_ON[COLLECTOR_ON.length - 1];
  const joins = all.lower.at.reduce((b, p, i, a) => (p.distanceTo(end) < a[b].distanceTo(end) ? i : b), 0);
  return (kept = { pipes: all, joins });
}

export interface ExhaustRide {
  n: number;
  load: number;
  /** km/h. */
  v: number;
  /** Seconds at full work, then standing. */
  pull: number;
  stand: number;
  /** While standing the engine idles, or is off. */
  idles: boolean;
  air: number;
}
/** Radial cells of a silencer: core, layers of packing, sleeve. */
const RINGS = PACKING.layers + 2;

/** Everything in one row: the walls of the five pipes, the gas in them, then for each silencer the rings of every cell and the gas. */
export interface Layout {
  width: number;
  wall: Record<Name, number>;
  gas: Record<Name, number>;
  /** Left (0) and right (1). */
  ring: [number, number];
  core: [number, number];
}
let row: Layout | null = null;
export function layout(): Layout {
  if (row) return row;
  const { pipes: P } = pipes();
  let at = 0;
  const take = (n: number): number => (at += n) - n;
  const names = Object.keys(P) as Name[];
  const wall = Object.fromEntries(names.map((k) => [k, take(P[k].n)])) as Record<Name, number>;
  const gas = Object.fromEntries(names.map((k) => [k, take(P[k].n)])) as Record<Name, number>;
  const ring: [number, number] = [take(SILENCER.n * RINGS), take(SILENCER.n * RINGS)];
  const core: [number, number] = [take(SILENCER.n), take(SILENCER.n)];
  return (row = { width: at, wall, gas, ring, core });
}
export const sleeveAt = (side: 0 | 1, j: number): number => layout().ring[side] + (j + 1) * RINGS - 1;

export interface ExhaustHeat {
  ride: ExhaustRide;
  t: Float64Array;
  T: Float32Array;
  /** Per moment kept, W over 20 °C: what the gas brings from the heads, what is given off by the pipes and silencers, what leaves with the gas; J held in the metal and the packing. */
  brings: Float64Array;
  gives: Float64Array;
  leaves: Float64Array;
  held: Float64Array;
}

const SIGMA = 5.67e-8;
/** Heat capacity of the burnt gas; its toughness and conductivity when hot (J/(kg·K), Pa·s, W/(m·K)). */
export const GAS = { cp: 1200, mu: 4.4e-5, k: 0.075, Pr: 0.72 };
/** From the gas to the wall (W/(m²·K)): a turbulent stream in a pipe, stirred by the pulses – most of all just after the valve. */
export function inside(flow: number, r: number, s: number): number {
  if (flow <= 0) return 0;
  const D = (2 * (r - 1)) / 1000;
  const Re = (4 * flow) / (Math.PI * D * GAS.mu);
  return (Math.max(4, 0.023 * Re ** 0.8 * GAS.Pr ** 0.4) * GAS.k * (1.3 + Math.exp(-s / 400))) / D;
}
/** From the wall to the air: across a round pipe in the wind, and what rises by itself. */
export function outside(v: number, r: number): number {
  const D = (2 * r) / 1000;
  const Re = ((v / 3.6) * D) / 3.6e-5;
  return 7 + (Re > 1 ? (0.26 * Re ** 0.6 * 0.89 * 0.045) / D : 0);
}

interface Phase {
  time: number;
  /** Gas of one cylinder, kg/s and °C; wind, km/h. */
  flow: number;
  gas: number;
  v: number;
}

function march(T: Float64Array, phases: Phase[], air: number, keep: ((t: number, sums: [number, number, number]) => void) | null, DT = STEP): void {
  const { pipes: P, joins } = pipes();
  const at = layout();
  const area = (r: number): number => (2 * Math.PI * r * 1e-6); // per mm of length, m²
  const mcp = GAS.cp;
  let now = 0;
  let steps = 0;
  const square = (x: number): number => x * x;
  const cold = square(square(air + 273.15));
  const radiates = (eps: number, K: number): number => eps * SIGMA * (square(square(K + 273.15)) - cold);
  for (const ph of phases) {
    const names = Object.keys(P) as Name[];
    const films = names.map((name) => {
      const b = P[name];
      const share = (i: number): number => (name === 'one' ? 2 : name === 'lower' && i >= joins ? 3 : 1);
      return {
        b,
        name,
        flow: Float64Array.from({ length: b.n }, (_, i) => ph.flow * share(i)),
        hi: Float64Array.from({ length: b.n }, (_, i) => inside(ph.flow * share(i), b.r[i], name === 'one' ? 250 + i * b.ds : i * b.ds)),
        ho: Float64Array.from({ length: b.n }, (_, i) => outside(ph.v * b.wind[i], b.r[i])),
      };
    });
    const ho = outside(ph.v * WIND.tail, 45);
    const N = Math.round(ph.time / DT);
    for (let q = 0; q < N; q++) {
      const brings = 4 * ph.flow * mcp * (ph.gas - 20);
      let gives = 0;
      let leaves = 0;
      const ends: Partial<Record<Name, number>> = {};
      for (const { b, name, flow, hi, ho: hoAt } of films) {
        const w0 = at.wall[name];
        const g0 = at.gas[name];
        let gas = name === 'one' ? (ends.A! + ends.B!) / 2 : ph.gas;
        let left = T[w0];
        for (let i = 0; i < b.n; i++) {
          if (name === 'lower' && i === joins) gas = (gas + 2 * ends.one!) / 3;
          const wall = b.wall[i];
          const Tw = T[w0 + i];
          const A = area(b.r[i]) * b.ds;
          let q0 = 0;
          if (flow[i] > 0) {
            const out = Tw + (gas - Tw) * Math.exp((-hi[i] * A) / (flow[i] * mcp));
            q0 = flow[i] * mcp * (gas - out);
            T[g0 + i] = (gas + out) / 2;
            gas = out;
          } else T[g0 + i] = Tw;
          const lost = A * (hoAt[i] * (Tw - air) + radiates(wall.eps, Tw));
          const G = (wall.k * area(b.r[i]) * wall.t) / b.ds; // W/K to the neighbour (mm cancel)
          const right = i < b.n - 1 ? T[w0 + i + 1] : Tw;
          T[w0 + i] = Tw + (DT * (q0 - lost + G * (left - Tw) + G * (right - Tw))) / (wall.rho * wall.cp * A * wall.t * 1e-3);
          gives += lost;
          left = Tw;
        }
        ends[name] = flow[0] > 0 ? gas : T[g0 + b.n - 1];
      }
      ([0, 1] as const).forEach((side) => {
        const flow = ph.flow * (side ? 3 : 1);
        let gas = ends[side ? 'lower' : 'upper']!;
        const h = inside(flow, CORE.r, 1000);
        for (let j = 0; j < SILENCER.n; j++) {
          const o = at.ring[side] + j * RINGS;
          const s = (j + 0.5) * SILENCER.ds;
          const A = area(CORE.r) * SILENCER.ds;
          let q0 = 0;
          if (flow > 0) {
            const out = T[o] + (gas - T[o]) * Math.exp((-h * A) / (flow * mcp));
            q0 = flow * mcp * (gas - out);
            T[at.core[side] + j] = (gas + out) / 2;
            gas = out;
          } else T[at.core[side] + j] = T[o];
          const thick = packingAt(s);
          const layer = thick / PACKING.layers;
          const shell = s < coneEnds ? TITANIUM : CARBON;
          const Ts = T[o + RINGS - 1];
          const lost = area(CORE.r + thick + 3) * SILENCER.ds * (ho * (Ts - air) + radiates(shell.eps, Ts));
          gives += lost;
          // Outwards through the packing, implicit (its layers are thin): one pass out, one back.
          let G0 = 0;
          for (let k = 0; k < RINGS; k++) {
            const C = ringCapacity(k, thick, shell) / DT;
            const G = k === RINGS - 1 ? 0 : (PACKING.k * area(CORE.r + layer * k) * SILENCER.ds) / ((k === 0 || k === RINGS - 2 ? layer / 2 : layer) * 1e-3);
            const pivot = C + G0 + G - (k ? G0 * up[k - 1] : 0);
            up[k] = G / pivot;
            rhs[k] = (C * T[o + k] + (k === 0 ? q0 : 0) - (k === RINGS - 1 ? lost : 0) + (k ? G0 * rhs[k - 1] : 0)) / pivot;
            G0 = G;
          }
          for (let k = RINGS - 1; k >= 0; k--) T[o + k] = rhs[k] + (k < RINGS - 1 ? up[k] * T[o + k + 1] : 0);
        }
        leaves += flow * mcp * (gas - 20);
      });
      if (keep && steps % KEEP === 0) keep(now, [brings, gives, leaves]);
      now += DT;
      steps++;
    }
  }
  if (keep) keep(now, [0, 0, 0]);
}
const up = new Float64Array(RINGS);
const rhs = new Float64Array(RINGS);

/** Thickness of the packing: thin where the cone starts and under the end cap. */
export const packingAt = (s: number): number => 3 + (PACKING.t - 3) * Math.min(1, s / 70) * (s > LEN - 22 ? 0.65 : 1);
function ringCapacity(k: number, thick: number, shell: Wall): number {
  const area = (r: number): number => 2 * Math.PI * r * 1e-6 * SILENCER.ds;
  const layer = thick / PACKING.layers;
  if (k === 0) return STEEL.rho * STEEL.cp * area(CORE.r) * CORE.t * 0.7e-3;
  if (k === RINGS - 1) return shell.rho * shell.cp * area(CORE.r + thick + 3) * shell.t * 1e-3;
  return PACKING.rho * PACKING.cp * area(CORE.r + layer * (k - 0.5)) * layer * 1e-3;
}
/** Heat held over 20 °C, J. */
function heldIn(T: ArrayLike<number>): number {
  const { pipes: P } = pipes();
  const at = layout();
  let sum = 0;
  for (const name of Object.keys(P) as Name[]) {
    const b = P[name];
    for (let i = 0; i < b.n; i++) sum += (T[at.wall[name] + i] - 20) * b.wall[i].rho * b.wall[i].cp * 2 * Math.PI * b.r[i] * b.ds * 1e-6 * b.wall[i].t * 1e-3;
  }
  for (const side of [0, 1] as const)
    for (let j = 0; j < SILENCER.n; j++) {
      const s = (j + 0.5) * SILENCER.ds;
      for (let k = 0; k < RINGS; k++) sum += (T[at.ring[side] + j * RINGS + k] - 20) * ringCapacity(k, packingAt(s), s < coneEnds ? TITANIUM : CARBON);
    }
  return sum;
}

const gasAt = (n: number, load: number): { flow: number; gas: number } => {
  const g = gasCycle(n, load);
  return { flow: g.flow, gas: g.exhaust };
};
/** Where an easy ride at 80 km/h leaves the pipes, for each temperature of the air. */
const easy = new Map<number, Float64Array>();
function start(air: number): Float64Array {
  let T = easy.get(air);
  if (!T) {
    T = new Float64Array(layout().width).fill(air);
    march(T, [{ time: 600, ...gasAt(EASY.n, EASY.load), v: 80 }], air, null, 1);
    easy.set(air, T);
  }
  return T.slice();
}

export function exhaustHeat(ride: ExhaustRide): ExhaustHeat {
  const T = start(ride.air);
  const { width } = layout();
  const rows = Math.round((ride.pull + ride.stand) / (STEP * KEEP)) + 1;
  const d: ExhaustHeat = { ride, t: new Float64Array(rows), T: new Float32Array(rows * width), brings: new Float64Array(rows), gives: new Float64Array(rows), leaves: new Float64Array(rows), held: new Float64Array(rows) };
  let i = 0;
  const off = { flow: 0, gas: ride.air };
  march(T, [{ time: ride.pull, ...gasAt(ride.n, ride.load), v: ride.v }, { time: ride.stand, ...(ride.idles ? gasAt(IDLE.n, IDLE.load) : off), v: 0 }], ride.air, (t, [brings, gives, leaves]) => {
    if (i >= rows) return;
    d.t[i] = t;
    d.T.set(T, i * width);
    d.held[i] = heldIn(T);
    [d.brings[i], d.gives[i], d.leaves[i]] = t >= ride.pull + ride.stand - 1e-9 ? [d.brings[i - 1], d.gives[i - 1], d.leaves[i - 1]] : [brings, gives, leaves];
    i++;
  });
  return d;
}
/** Where a point lies over the silencer on its side: along the axis from the inlet and away from it, mm. */
export function onSilencer(x: number, y: number, z: number): { side: 0 | 1; s: number; r: number } {
  const side = z > 0 ? 1 : 0;
  const [dx, dy, dz] = [x - FRONT.x, y - FRONT.y, z - (side ? SIDE : -SIDE)];
  const s = dx * DIR.x + dy * DIR.y;
  return { side, s, r: Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - s * s)) };
}
