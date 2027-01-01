/**
 * What the jet's finite element models have in common: the metals, a model on meshes of four sizes, beams and turning
 * discs as plane models, and the solutions from the textbook that they are checked against. Meshing, solver and plots are
 * the bike's (superbike/fea.ts, feaBodies.ts), which know nothing of a bike.
 *
 * Every part is a free body: all the forces on it, those of its supports too, are in balance. Units: mm, N, MPa.
 */
import type { LText, LabValue, LabWarning, StrengthCheck, StressPlot, StressResult } from '../../core/types';
import { lt } from '../../i18n';
import { convergencePlot, finishMesh, loadPlate, modelOf, type Convergence, type NodeLoad, type PlateMesh, type PlateModel, type PlateSolution, type Pt } from '../superbike/fea';
import { freePlate, stripMesh, type PointForce } from '../superbike/feaBodies';

export const L = (bg: string, en: string): LText => ({ bg, en });
/** With a comma: `tr` makes it a point in English. In the English text of an `L` use `pt`. */
export const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
export const pt = (v: number, d = 0): string => v.toFixed(d);
export const kN = (f: number): string => `${nb(f / 1000, Math.abs(f) < 99500 ? 1 : 0)} kN`;
export const kNm = (m: number): string => `${nb(m / 1e6, Math.abs(m) < 99.5e6 ? 1 : 0)} kN·m`;

// ---------------------------------------------------------------------------------------------------------- metals

/** E and Rp0,2 in MPa at the temperature of the part, density in kg/m³. Values of data sheets, rounded; which metal is where is assumed. */
export interface Metal {
  name: LText;
  E: number;
  nu: number;
  Rp: number;
  rho: number;
}
export const TITANIUM: Metal = { name: L('титан Ti-6Al-4V', 'titanium Ti-6Al-4V'), E: 114000, nu: 0.34, Rp: 880, rho: 4430 };
export const HOT_TITANIUM: Metal = { name: L('титан Ti-6Al-4V при 250 °C', 'titanium Ti-6Al-4V at 250 °C'), E: 98000, nu: 0.34, Rp: 620, rho: 4430 };
export const GEAR_STEEL: Metal = { name: L('стомана 300M', '300M steel'), E: 205000, nu: 0.3, Rp: 1580, rho: 7830 };
export const STEEL: Metal = { name: L('стомана 34CrNiMo6', '34CrNiMo6 steel'), E: 210000, nu: 0.3, Rp: 900, rho: 7850 };
export const NICKEL: Metal = { name: L('никелова сплав 718 при 550 °C', 'nickel alloy 718 at 550 °C'), E: 170000, nu: 0.3, Rp: 1000, rho: 8190 };
/** Safety against yield asked for; of turning discs, whose load is known exactly, less is asked. */
export const S_REQ = 1.5;
export const S_DISC = 1.2;

// ----------------------------------------------------------------------------------------------- a model on four meshes

/** `counts`: where the peak is looked for, if not everywhere. The sizes of the four meshes are given from coarse to fine; the panel shows this one. */
export const SHOWN = 2;

export interface Fem {
  /** The shown model, worked out in small steps (fea.ts). */
  steps: Generator<void, PlateModel>;
  /** Its solutions, one for each unit load. */
  sols(): PlateSolution[];
  /** The peak on each of the four meshes under the unit loads times `ks`. */
  study(ks: number[]): Pick<Convergence, 'elements' | 'peak'>;
}
export function fem(sizes: number[], mesh: (size: number) => PlateMesh, metal: Metal, loads: ((m: PlateMesh) => NodeLoad[])[], counts?: (x: number, y: number) => boolean): Fem {
  function* build(size: number): Generator<void, PlateModel> {
    const m = mesh(size);
    yield;
    return yield* freePlate(m, { E: metal.E, nu: metal.nu, t: 1 });
  }
  const solve = (m: PlateModel): PlateSolution[] => {
    const { x, y, tri } = m.mesh;
    const mean = (v: Float64Array, e: number): number => (v[tri[3 * e]] + v[tri[3 * e + 1]] + v[tri[3 * e + 2]]) / 3;
    const far = Uint8Array.from({ length: tri.length / 3 }, (_, e) => (!counts || counts(mean(x, e), mean(y, e)) ? 1 : 0));
    return loads.map((l) => ({ ...loadPlate(m, l(m.mesh), 0), far }));
  };
  const steps = build(sizes[SHOWN]);
  let shown: PlateSolution[] | null = null;
  const sols = (): PlateSolution[] => (shown ??= solve(modelOf(steps)));
  return {
    steps,
    sols,
    study(ks) {
      const all = sizes.map((s, i) => mix(i === SHOWN ? sols() : solve(modelOf(build(s))), ks));
      return { elements: all.map((s) => s.mesh.tri.length / 3), peak: all.map((s) => s.peak) };
    },
  };
}

/** Solutions of one model under several loads, added up (the response is linear). */
export function mix(list: PlateSolution[], ks: number[]): PlateSolution {
  const { mesh, fixed } = list[0];
  const sum = (of: (s: PlateSolution) => Float64Array): Float64Array => Float64Array.from(of(list[0]), (_, i) => list.reduce((t, s, k) => t + ks[k] * of(s)[i], 0));
  const [u, sx, sy, txy] = [sum((s) => s.fem.u), sum((s) => s.fem.sx), sum((s) => s.fem.sy), sum((s) => s.fem.txy)];
  const vm = Float64Array.from(sx, (x, e) => Math.sqrt(x * x - x * sy[e] + sy[e] ** 2 + 3 * txy[e] ** 2));
  const { x, y, tri } = mesh;
  const nodalVm = new Float64Array(x.length);
  const weight = new Float64Array(x.length);
  const far = Uint8Array.from(list[0].far, (_, e) => (list.every((s) => s.far[e]) ? 1 : 0));
  let [peak, peakAt]: [number, Pt] = [0, [0, 0]];
  for (let e = 0; e < vm.length; e++) {
    const [a, b, c] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
    const area = Math.abs((x[b] - x[a]) * (y[c] - y[a]) - (x[c] - x[a]) * (y[b] - y[a])) / 2;
    for (const n of [a, b, c]) {
      nodalVm[n] += area * vm[e];
      weight[n] += area;
    }
    if (far[e] && vm[e] > peak) [peak, peakAt] = [vm[e], [(x[a] + x[b] + x[c]) / 3, (y[a] + y[b] + y[c]) / 3]];
  }
  for (let n = 0; n < nodalVm.length; n++) nodalVm[n] /= weight[n] || 1;
  const loads = list.flatMap((s, k) => (ks[k] ? s.loads.map((l) => ({ node: l.node, fx: l.fx * ks[k], fy: l.fy * ks[k] })) : []));
  return { mesh, fixed, loads, far, peak, peakAt, fem: { ...list[0].fem, u, sx, sy, txy, vm, nodalVm } };
}

/** The middles of the nine small triangles in a triangle, as shares of its corners. */
const NINTHS = [[7, 1, 1], [1, 7, 1], [1, 1, 7], [4, 4, 1], [4, 1, 4], [1, 4, 4], [5, 2, 2], [2, 5, 2], [2, 2, 5]].map((p) => p.map((v) => v / 9));
/** Thickness of each triangle: the mean over it, so that a step that runs through a triangle counts for its share. */
export function thick(mesh: PlateMesh, of: (x: number, y: number) => number): PlateMesh {
  const { x, y, tri } = mesh;
  mesh.depth = Float64Array.from({ length: tri.length / 3 }, (_, e) => {
    const [a, b, c] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
    return NINTHS.reduce((t, [p, q, r]) => t + of(p * x[a] + q * x[b] + r * x[c], p * y[a] + q * y[b] + r * y[c]), 0) / 9;
  });
  return mesh;
}
/** Triangles that are already there, as a mesh for the plots, node for node. */
export function asPlate(x: Float64Array, y: Float64Array, tri: Int32Array, h: number): PlateMesh {
  const m = finishMesh(x, y, Array.from(tri), h);
  const map = new Int32Array(x.length);
  // `finishMesh` numbers the nodes in the order in which the triangles name them: back to the order given.
  m.tri.forEach((n, i) => (map[n] = tri[i]));
  const boundary = new Uint8Array(x.length);
  m.boundary.forEach((on, n) => (boundary[map[n]] = on));
  return { ...m, x, y, tri, edges: m.edges.map((n) => map[n]), boundary };
}

/** A flat ring of even cells: layers from the bore (radius a) to the rim (b), the same pieces round each. */
export function ringMesh(a: number, b: number, h: number): PlateMesh {
  const layers = Math.max(2, Math.round((b - a) / h));
  const round = 4 * Math.round((Math.PI * (a + b)) / h / 4);
  const at = (i: number, j: number): number => i * round + (j % round);
  const [x, y]: [number[], number[]] = [[], []];
  const tri: number[] = [];
  for (let i = 0; i <= layers; i++)
    for (let j = 0; j < round; j++) {
      const r = a + ((b - a) * i) / layers;
      x.push(r * Math.cos((2 * Math.PI * j) / round));
      y.push(r * Math.sin((2 * Math.PI * j) / round));
      if (i === layers) continue;
      const [p, q, s, t] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      tri.push(...((i + j) % 2 ? [p, q, s, p, s, t] : [p, q, t, q, s, t]));
    }
  return finishMesh(Float64Array.from(x), Float64Array.from(y), tri, h);
}
/** The metal that rounds a corner at (x, y): the corner opens towards (sx, sy), signs; r is the radius. */
export const fillet = (x: number, y: number, sx: number, sy: number, r: number): Pt[] => {
  const arc = Array.from({ length: 13 }, (_, i): Pt => [x + sx * r * (1 - Math.cos((Math.PI * i) / 24)), y + sy * r * (1 - Math.sin((Math.PI * i) / 24))]);
  // (A little into the solid on both sides, so that no gap is left.)
  return [[x - sx, y - sy], [x - sx, y + sy * r], ...arc, [x + sx * r, y - sy]];
};
export const circle = (x: number, y: number, r: number, n = 96): Pt[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos((2 * Math.PI * i) / n), y + r * Math.sin((2 * Math.PI * i) / n)]);
export const rect = (x0: number, x1: number, y0: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** Length of the chord of a circle at `y` from its middle. */
export const chord = (r: number, y: number): number => 2 * Math.sqrt(Math.max(0, r * r - y * y));
/** Straight lines through the points [at, value]; level beyond the ends. */
export const table = (list: [number, number][]) => (v: number): number => {
  const i = list.findIndex((p) => p[0] >= v);
  if (i < 0) return list[list.length - 1][1];
  if (!i) return list[0][1];
  const [[a, p], [b, q]] = [list[i - 1], list[i]];
  return p + ((q - p) * (v - a)) / (b - a);
};
/** The metal that belongs to each node, mm³: a third of every triangle round it. */
const known = new WeakMap<PlateMesh, Float64Array>();
function volumes(mesh: PlateMesh): Float64Array {
  let out = known.get(mesh);
  if (out) return out;
  const { x, y, tri, depth } = mesh;
  out = new Float64Array(x.length);
  for (let e = 0; e < tri.length / 3; e++) {
    const [a, b, c] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
    const v = (Math.abs((x[b] - x[a]) * (y[c] - y[a]) - (x[c] - x[a]) * (y[b] - y[a])) * (depth?.[e] ?? 1)) / 6;
    for (const n of [a, b, c]) out[n] += v;
  }
  known.set(mesh, out);
  return out;
}
/**
 * The metal in a zone takes a force and a moment about the origin, each piece by its volume. (feaBodies' `spread` gives every
 * node the same: too much for thin edges, and it needs a force to give a moment.)
 */
export function grip(mesh: PlateMesh, zone: (x: number, y: number) => boolean, [fx, fy]: Pt, m: number): NodeLoad[] {
  const nodes: number[] = [];
  for (let n = 0; n < mesh.x.length; n++) if (zone(mesh.x[n], mesh.y[n])) nodes.push(n);
  if (nodes.length < 2) throw new Error('no nodes to load');
  const w = volumes(mesh);
  const all = nodes.reduce((t, n) => t + w[n], 0);
  const mean = (v: Float64Array): number => nodes.reduce((t, n) => t + w[n] * v[n], 0) / all;
  const [cx, cy] = [mean(mesh.x), mean(mesh.y)];
  const polar = nodes.reduce((t, n) => t + w[n] * ((mesh.x[n] - cx) ** 2 + (mesh.y[n] - cy) ** 2), 0);
  const turn = (m - cx * fy + cy * fx) / polar;
  return nodes.map((node) => ({ node, fx: w[node] * (fx / all - turn * (mesh.y[node] - cy)), fy: w[node] * (fy / all + turn * (mesh.x[node] - cx)) }));
}

// ------------------------------------------------------------------------------------------------- beams along the x axis

/** A beam seen from the side: its ends, half its height, and the width of the material across the picture at height v. */
export interface Beam {
  from: number;
  to: number;
  half(s: number): number;
  width(s: number, v: number): number;
  /** Where the lines along the beam lie, 0…1 from one edge to the other, for a mesh of n layers. */
  lines?(n: number): number[];
}
/** Lines closer together at the edges, where a round section is thickest and the stress highest. */
const round = (n: number): number[] => Array.from({ length: n + 1 }, (_, j) => (1 - Math.cos((Math.PI * j) / n)) / 2);

/** A force on a beam, and over what length to each side it goes in. */
export interface BeamLoad extends PointForce {
  over?: number;
}

export function beamMesh(b: Beam, n: number): PlateMesh {
  const mid = b.half((b.from + b.to) / 2);
  const count = Math.round((b.to - b.from) / ((2.6 * mid) / n));
  const at = Array.from({ length: count + 1 }, (_, i) => b.from + ((b.to - b.from) * i) / count);
  const lines = (b.lines ?? round)(n);
  return stripMesh({
    sections: at.map((s) => ({ from: [s, -b.half(s)], to: [s, b.half(s)] })),
    lines,
    depth(i, p, q) {
      const s = (at[i - 0.5] + at[i + 0.5]) / 2;
      const h = b.half(s);
      let sum = 0;
      for (let k = 0; k < 12; k++) sum += b.width(s, (2 * (p + ((q - p) * (k + 0.5)) / 12) - 1) * h);
      return Math.max(0.05, sum / 12);
    },
  });
}

/** A moment on a beam, N·mm, anticlockwise, as two forces along it. */
export const couple = (s: number, m: number): BeamLoad[] => [{ at: [s, 1], f: [-m, 0] }, { at: [s, 0], f: [m, 0] }];

/** What beam theory says at a place: area, second moment of area, and from the forces before it the pull and the moment. */
export function section(b: Beam, loads: BeamLoad[], s: number): { A: number; I: number; N: number; M: number; edge: number } {
  const h = b.half(s);
  let [A, I] = [0, 0];
  const n = 400;
  for (let k = 0; k < n; k++) {
    const v = ((2 * (k + 0.5)) / n - 1) * h;
    const d = (b.width(s, v) * 2 * h) / n;
    A += d;
    I += d * v * v;
  }
  let [N, M] = [0, 0];
  for (const { at, f, over = 0 } of loads) {
    // (A force that goes in over a length counts as far as it has gone in.)
    const part = over ? Math.min(1, Math.max(0, (s - at[0] + over) / (2 * over))) : at[0] < s ? 1 : 0;
    N -= f[0] * part;
    const arm = over && part < 1 ? over * part : s - at[0];
    M += part * (f[1] * arm + f[0] * at[1]);
  }
  return { A, I, N, M, edge: h };
}
/** Stress along the beam at the place s, height v (M bends the upper side, +v, into compression). */
export const beamStress = (b: Beam, loads: BeamLoad[], s: number, v: number): number => {
  const { A, I, N, M } = section(b, loads, s);
  return N / A - (M * v) / I;
};
/** The stress along the beam in the finite elements: [place, stress at the middle of the outer layer, its height], upper or lower side. */
export function outer(sol: PlateSolution, side: 1 | -1): { s: number; v: number; stress: number }[] {
  const { x, y, tri } = sol.mesh;
  // (`stripMesh` lays the cells section by section; two triangles to a cell.)
  const cells: { s: number; v: number; stress: number }[] = [];
  for (let e = 0; e < tri.length / 3; e += 2) {
    const six = [0, 1, 2, 3, 4, 5].map((k) => tri[3 * e + k]);
    cells.push({ s: six.reduce((t, n) => t + x[n], 0) / 6, v: six.reduce((t, n) => t + y[n], 0) / 6, stress: (sol.fem.sx[e] + sol.fem.sx[e + 1]) / 2 });
  }
  const layers = cells.findIndex((c, i) => i > 0 && c.v < cells[i - 1].v) || cells.length;
  return cells.filter((_, i) => i % layers === (side > 0 ? layers - 1 : 0));
}

// ------------------------------------------------------------------------------------------------------- turning discs

/** A disc of changing thickness: radii, thickness at a radius (mm). `pull` is what hangs on its rim, as a force for each radian (N). */
export interface Disc {
  a: number;
  b: number;
  depth(r: number): number;
}
/** ρ·ω², N/mm⁴, from kg/m³ and rad/s. */
export const spin = (rho: number, w: number): number => rho * w * w * 1e-12;

/**
 * The exact stresses of such a disc in plane stress: the two equations of the ring (balance and stretching) followed from
 * the bore outwards in small steps, twice; the two are added so that the rim carries its pull.
 */
export function discTheory(d: Disc, metal: Metal, w: number, pull: number, n = 2000): { r: number[]; hoop: number[]; radial: number[] } {
  const q = spin(metal.rho, w);
  const dr = (d.b - d.a) / n;
  // F = σr·h·r, u the growth of the radius. u' = (σr − ν·σθ)/E, F' = σθ·h − ρω²r²·h, σθ = E·u/r + ν·σr.
  const run = (u0: number, k: number): { u: number[]; F: number[] } => {
    const out = { u: [u0], F: [0] };
    const slope = (r: number, u: number, F: number): Pt => {
      const h = d.depth(r);
      const sr = F / (h * r);
      const st = (metal.E * u) / r + metal.nu * sr;
      return [(sr - metal.nu * st) / metal.E, st * h - k * q * r * r * h];
    };
    for (let i = 0; i < n; i++) {
      const r = d.a + i * dr;
      const [u, F] = [out.u[i], out.F[i]];
      const k1 = slope(r + 1e-9, u, F);
      const k2 = slope(r + dr / 2, u + (k1[0] * dr) / 2, F + (k1[1] * dr) / 2);
      const k3 = slope(r + dr / 2, u + (k2[0] * dr) / 2, F + (k2[1] * dr) / 2);
      const k4 = slope(r + dr - 1e-9, u + k3[0] * dr, F + k3[1] * dr);
      out.u.push(u + (dr * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])) / 6);
      out.F.push(F + (dr * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])) / 6);
    }
    return out;
  };
  const [turning, still] = [run(0, 1), run(1, 0)];
  const c = (pull - turning.F[n]) / still.F[n];
  const r = turning.u.map((_, i) => d.a + i * dr);
  const radial = r.map((x, i) => (turning.F[i] + c * still.F[i]) / (x * d.depth(Math.min(d.b - 1e-9, Math.max(d.a + 1e-9, x)))));
  return { r, radial, hoop: r.map((x, i) => (metal.E * (turning.u[i] + c * still.u[i])) / x + metal.nu * radial[i]) };
}

/** A mass that turns: every triangle pulls outwards from `centre`, or along the x axis only for a blade (r = x). */
export function whirl(mesh: PlateMesh, metal: Metal, w: number, blade = false): NodeLoad[] {
  const { x, y, tri, depth } = mesh;
  const q = spin(metal.rho, w);
  const f = new Float64Array(2 * x.length);
  for (let e = 0; e < tri.length / 3; e++) {
    const [a, b, c] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
    const area = Math.abs((x[b] - x[a]) * (y[c] - y[a]) - (x[c] - x[a]) * (y[b] - y[a])) / 2;
    const m = (q * area * depth![e]) / 3;
    const [cx, cy] = [(x[a] + x[b] + x[c]) / 3, blade ? 0 : (y[a] + y[b] + y[c]) / 3];
    for (const k of [a, b, c]) {
      f[2 * k] += m * cx;
      f[2 * k + 1] += m * cy;
    }
  }
  return Array.from(x, (_, node) => ({ node, fx: f[2 * node], fy: f[2 * node + 1] }));
}

// --------------------------------------------------------------------------------------------- what the panel shows of each

/** What the panel's sliders say: load factor, sinking speed (m/s), friction of the tyre at touch-down, speed of the high-pressure spool. */
export interface JetCase {
  n: number;
  sink: number;
  mu: number;
  rpm: number;
  angles: Record<string, number>;
}
export interface FemPart {
  name: LText;
  title: LText;
  steps: Generator<void, PlateModel>;
  of(c: JetCase): StressResult;
  /** For the test that works the convergence out again, and the loads on paper and on the nodes. */
  study(): Pick<Convergence, 'elements' | 'peak'>;
  solution(c: JetCase): PlateSolution;
}

export const check = (metal: Metal, label: LText, stress: number, note: LText, required = S_REQ): StrengthCheck => ({
  label,
  formula: 'σ_vM,max ≤ Rp0,2 / S',
  stress,
  limit: metal.Rp,
  unit: 'MPa',
  safety: metal.Rp / Math.max(stress, 1e-9),
  required,
  note,
});
export const material = (m: Metal): LabValue => ({
  label: L('Материал (приет)', 'Material (assumed)'),
  value: `${lt(m.name)}: E = ${nb(m.E / 1000)} GPa, Rp0,2 = ${m.Rp} MPa`,
});
export const size = (s: PlateSolution): LabValue => ({ label: L('Елементи / възли', 'Elements / nodes'), value: `${s.mesh.tri.length / 3} / ${s.mesh.x.length}` });
/** The finite elements against the known solution, at the same place. */
export const versus = (where: LText, got: number, known: number): LabValue => ({
  label: L(`Сверка: ${where.bg}`, `Check: ${where.en}`),
  value: Math.abs(known) < 1e-6 ? '–' : `${nb(got)} / ${nb(known)} MPa (${got >= known ? '+' : '−'}${nb(Math.abs(got / known - 1) * 100, 1)} %)`,
});
export const study = (c: Pick<Convergence, 'elements' | 'peak'>, title: LText, peak: number): StressPlot =>
  convergencePlot(L('Сходимост на мрежата', 'Mesh convergence'), () => [{ ...c, title, shown: SHOWN, peak: c.peak.map((p) => (p * peak) / c.peak[SHOWN]) }]);
export const BALANCE: LabWarning = {
  level: 'info',
  text: L(
    'Детайлът е отделен от самолета: белите стрелки са всички сили върху него, също и тези от опорите. Те се уравновесяват, затова няма изкуствено закрепване.',
    'The part is cut free from the jet: the white arrows are all the forces on it, those of its supports too. They are in balance, so nothing holds it artificially.',
  ),
};
export const info = (bg: string, en: string): LabWarning => ({ level: 'info', text: L(bg, en) });
export const STANDING = info('Двигателят не работи, затова тук няма товар. Вдигнете оборотите с плъзгача на модела.', 'The engine is not running, so there is no load here. Raise the speed with the model slider.');
export const FEM_LINE = { label: L('крайни елементи', 'finite elements'), colour: '#ff9f43' };
export const KNOWN = '#3d8bff';
