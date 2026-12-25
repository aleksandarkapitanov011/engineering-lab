/**
 * Stresses round the drilled holes of a brake disc that is warm unevenly (heatDisc.ts), by finite elements.
 *
 * The holes repeat 24 times round the ring, so one twenty-fourth of it is enough: a sector with one hole of each row,
 * cut well away from them. On its two cuts acts what the rest of the ring does to it – the exact stresses of a plain
 * ring – and the elements swell by α·ΔT. The mesh is much finer than that of the whole ring in the FEA section, whose
 * elements are nearly as big as the holes.
 */
import { solveSwollen } from '../../core/fem2d';
import type { LText } from '../../core/types';
import { DISC_HALF, ROTOR } from './brakes';
import { modelOf, squareMesh, stepOf, type Convergence, type PlateModel, type PlateSolution, type Pt } from './fea';
import { freePlate } from './feaBodies';
import { STEEL, ringStress, yieldAt, type DiscHeat } from './heatDisc';
import { circle } from './stressParts';

const L = (bg: string, en: string): LText => ({ bg, en });
/** The first hole of each row, from the inner one outwards: radius and angle. */
const ROW = [...new Set(ROTOR.holes.map(([r]) => r))].map((r) => ROTOR.holes.filter((h) => h[0] === r).reduce((a, b) => (b[1] < a[1] ? b : a)));
const PITCH = (2 * Math.PI * ROW.length) / ROTOR.holes.length;
/** The holes stand in the middle of the sector. */
const MIDDLE = (Math.min(...ROW.map((h) => h[1])) + Math.max(...ROW.map((h) => h[1]))) / 2;
/** The sector is drawn with its middle upwards. */
const turn = Math.PI / 2 - MIDDLE;

export function* sectorModel(h: number): Generator<void, PlateModel> {
  const arc = (r: number, a: number, b: number): Pt[] => Array.from({ length: 25 }, (_, i) => {
    const q = a + ((b - a) * i) / 24;
    return [r * Math.cos(q), r * Math.sin(q)];
  });
  const [a, b] = [Math.PI / 2 - PITCH / 2, Math.PI / 2 + PITCH / 2];
  const mesh = squareMesh([[...arc(ROTOR.rOut, a, b), ...arc(ROTOR.rIn, b, a)]], ROW.map(([r, q]) => circle(r * Math.cos(q + turn), r * Math.sin(q + turn), ROTOR.hole, 32)), h);
  yield;
  return yield* freePlate(mesh, { E: STEEL.E, nu: STEEL.nu, t: 2 * DISC_HALF });
}

/** Stresses are read no nearer to the two cuts than this (mm); the holes are 10 mm away. */
const CUT = 3;
const H = [0.98, 0.7, 0.5, 0.35];
const SHOWN = 2;
export const sectorSteps = sectorModel(H[SHOWN]);

/** Works out the sector's model, a few milliseconds at a time. */
export function* prepareSector(): Generator<void> {
  while (stepOf(sectorSteps)) yield;
}

/** Ring by ring values (middles `r`, evenly spaced) at any radius. */
const between = (r: number[], v: ArrayLike<number>) => (at: number): number => {
  const x = Math.max(0, Math.min(r.length - 1.001, (at - r[0]) / (r[1] - r[0])));
  const i = Math.floor(x);
  return v[i] + (v[i + 1] - v[i]) * (x - i);
};

/** The sector as warm as `T` ring by ring (°C); `cold`: the temperature without stresses. */
export function heatedSector(r: number[], T: ArrayLike<number>, cold: number, plate = modelOf(sectorSteps)): { sol: PlateSolution; T: Float64Array } {
  const { mesh } = plate;
  const t = 2 * DISC_HALF;
  const warm = between(r, T);
  const hoop = between(r, ringStress(r, T, cold).hoop);
  const temps = Float64Array.from(mesh.x, (x, n) => warm(Math.hypot(x, mesh.y[n])));
  const free = temps.map((v) => STEEL.alpha * (v - cold));
  // The nodes on the two cuts, from the inside out: each carries the stress over its share of the cut.
  const loads = [-1, 1].flatMap((side) => {
    const q = Math.PI / 2 + (side * PITCH) / 2;
    const [ux, uy] = [Math.cos(q), Math.sin(q)];
    const on = Array.from(mesh.x, (_, n) => n)
      .filter((n) => Math.abs(mesh.x[n] * uy - mesh.y[n] * ux) < 0.02 * mesh.h)
      .map((n) => ({ node: n, r: mesh.x[n] * ux + mesh.y[n] * uy }))
      .sort((m, n) => m.r - n.r);
    const parts = on.map(({ node, r: at }, i) => {
      const [lo, hi] = [i ? (on[i - 1].r + at) / 2 : at, i + 1 < on.length ? (on[i + 1].r + at) / 2 : at];
      return { node, wide: hi - lo, f: hoop((lo + hi) / 2) * (hi - lo) * t };
    });
    // (A free ring pulls as much as it pushes on a cut; the trifle left over by the summing goes evenly over it.)
    const over = parts.reduce((k, p) => k + p.f, 0) / parts.reduce((k, p) => k + p.wide, 0);
    return parts.map(({ node, wide, f }) => ({ node, fx: -side * uy * (f - over * wide), fy: side * ux * (f - over * wide) }));
  });
  const fem = solveSwollen(plate.held, mesh, { E: STEEL.E, nu: STEEL.nu, t }, free, loads);
  // Beside the cuts the squares are trimmed to slivers and the forces act at single points: not a place to read stresses.
  const far = new Uint8Array(fem.vm.length);
  let peak = 0;
  let peakAt: Pt = [0, 0];
  fem.vm.forEach((s, e) => {
    const n = [mesh.tri[3 * e], mesh.tri[3 * e + 1], mesh.tri[3 * e + 2]];
    const [x, y] = [n.reduce((k, i) => k + mesh.x[i], 0) / 3, n.reduce((k, i) => k + mesh.y[i], 0) / 3];
    if ((PITCH / 2 - Math.abs(Math.atan2(x, y))) * Math.hypot(x, y) < CUT) return;
    far[e] = 1;
    if (s > peak) [peak, peakAt] = [s, [x, y]];
  });
  return { sol: { mesh, fem, fixed: [], loads, far, peak, peakAt }, T: temps };
}

/**
 * The stress at the two edges of a small hole in each row, by hand: three times the hoop stress at its middle, twice
 * what that changes by to the edge, less the radial one.
 */
export function holeEdges(r: number[], T: ArrayLike<number>, cold: number): { r: number; stress: number; T: number }[] {
  const s = ringStress(r, T, cold);
  const [hoop, radial, warm] = [between(r, s.hoop), between(r, s.radial), between(r, T)];
  const a = ROTOR.hole;
  return ROW.flatMap(([R]) => {
    const slope = (hoop(R + a) - hoop(R - a)) / 2;
    return [-1, 1].map((side) => ({ r: R + side * a, stress: 3 * hoop(R) + 2 * side * slope - radial(R), T: warm(R + side * a) }));
  });
}

/** The moment (index) when the edges of the holes are worked hardest. */
export function worstAtHoles(d: DiscHeat): number {
  const { r, nr } = d.grid;
  const cold = yieldAt(d.ride.air);
  let [most, at] = [0, 0];
  for (let m = 1; m < d.t.length; m++)
    for (const e of holeEdges(r, d.mean.subarray(m * nr, (m + 1) * nr), d.ride.air)) {
      const u = Math.abs(e.stress) / (cold + yieldAt(e.T));
      if (u > most) [most, at] = [u, m];
    }
  return at;
}

/** Peaks on four meshes, the ring 100 K warmer at the outer edge than at the inner one, evenly between (a test works them out again). */
export const HOLE_CONVERGENCE: Convergence = { title: L('Дупки на диска', 'Holes of the disc'), elements: [3622, 7114, 13952, 28466], peak: [196.128783, 208.164553, 221.009977, 223.867509], shown: SHOWN };
export function solveHoleStudy(): { elements: number[]; peak: number[] } {
  const r = Array.from({ length: 49 }, (_, i) => ROTOR.rIn + 0.5 + i);
  const T = r.map((x) => (100 * (x - ROTOR.rIn)) / (ROTOR.rOut - ROTOR.rIn));
  const all = H.map((h) => heatedSector(r, T, 0, modelOf(sectorModel(h))).sol);
  return { elements: all.map((s) => s.mesh.tri.length / 3), peak: all.map((s) => s.peak) };
}
