/**
 * More of the bike's parts under finite elements (the FEA panel, stress.ts), each a free body with all the forces on
 * it in balance (feaBodies.ts):
 *
 *  - a con rod (Ti-6Al-4V): pulled by the piston's inertia at the top dead centre between exhaust and intake, pushed by
 *    the burning mixture at the next one. Eyes and shank as in the model, with the rounded corners a real rod has;
 *  - the rocker of the rear shock (two 7075-T6 plates): the shock, the tie rod and the pin on the swingarm;
 *  - the swingarm (6082-T6): both box-section arms as one strip in the side view, loaded at the axle by the road and the
 *    chain, held by the rocker's pin and the spindle;
 *  - a fork leg under braking: the inner tube on its two bushes, the outer tube in the two triple clamps.
 *
 * The forces of the suspension are those of a quick, even push (statics), the road's times the bump factor of the panel.
 * Wall thicknesses are assumed (the model has solid shapes): see WALL. Units: mm, N, MPa.
 */
import type { LText, LabValue, LabWarning, StrengthCheck, StressField, StressPlot, StressResult, Vec3 } from '../../core/types';
import type { FemResult } from '../../core/fem2d';
import { PATH } from './chain';
import { BORE_R, CRANK_R, CYLS, ROD, ROD_SHAPE, rodPlace } from './engine';
import { contourPlot, convergencePlot, deformedPlot, loadPlate, locator, insidePoly, modelOf, nearestOnPoly, squareMesh, type Convergence, type PlateModel, type PlateSolution, type Pt } from './fea';
import { beamPlot, bearing, freePlate, spread, stripMesh, tubeDepth, type PointForce, type Strip } from './feaBodies';
import { CLAMP, FOOT_TOP, LEG_X, LEG_Z, OUTER_BOTTOM, R_INNER, R_OUTER, TOP } from './fork';
import type { BikeForces } from './forces';
import { PLATE, ROCKER, ROCKER_GAP, hullOf } from './linkage';
import { FW, F_TYRE, RAKE_DEG, RW, S } from './params';
import { M_PEAK, torque } from './physics';
import { LAMBDA, M_PISTON } from './physicsMore';
import { SHOCK_BOTTOM, SHOCK_TOP } from './shock';
import { CORNER, PIVOT, armStations } from './swingarm';

const L = (bg: string, en: string): LText => ({ bg, en });
export const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
export const kN = (f: number): string => (Math.abs(f) >= 1000 ? `${nb(f / 1000, 2)} kN` : `${Math.round(f)} N`);

export interface Metal {
  name: string;
  E: number;
  nu: number;
  Rp: number;
}
export const AL7075: Metal = { name: '7075-T6', E: 71700, nu: 0.33, Rp: 460 };
const AL6082: Metal = { name: '6082-T6', E: 70000, nu: 0.33, Rp: 260 };
const TI64: Metal = { name: 'Ti-6Al-4V', E: 114000, nu: 0.34, Rp: 880 };
export const CRMO: Metal = { name: '34CrNiMo6', E: 210000, nu: 0.3, Rp: 900 };
/** Safety against yield asked for. */
export const S_REQ = 1.5;

/** Assumed walls (mm) of the swingarm's box, the fork's outer and inner tube. */
export const WALL = { arm: 4, outer: 4.5, inner: 2.5 };

export interface StressCase {
  forces: BikeForces;
  rpm: number;
  angles: Record<string, number>;
  /** Deceleration of the braking (g). */
  brakeG: number;
  /** The road's push on the rear wheel in a bump, as a multiple of the steady wheel load. */
  bump: number;
}

export const check = (metal: Metal, label: LText, stress: number, note: LText): StrengthCheck => ({
  label,
  formula: 'σ_vM,max ≤ Rp0,2 / S',
  stress,
  limit: metal.Rp,
  unit: 'MPa',
  safety: metal.Rp / Math.max(stress, 1e-9),
  required: S_REQ,
  note,
});
export const material = (m: Metal): LabValue => ({ label: L('Материал', 'Material'), value: `${m.name}: E = ${nb(m.E / 1000, 1)} GPa, ν = ${nb(m.nu, 2)}, Rp0,2 = ${m.Rp} MPa` });
export const size = (label: LText, s: PlateSolution): LabValue => ({ label, value: `${s.mesh.tri.length / 3} / ${s.mesh.x.length}` });
export const ELEMENTS = L('Елементи / възли', 'Elements / nodes');
export const BALANCE: LabWarning = {
  level: 'info',
  text: L(
    'Детайлът е отделен от мотора: белите стрелки са всички сили върху него, също и тези от опорите. Те се уравновесяват, затова няма изкуствено закрепване.',
    'The part is cut free from the bike: the white arrows are all the forces on it, those of its supports too. They are in balance, so nothing holds it artificially.',
  ),
};

export const circle = (x: number, y: number, r: number, n = 96): Pt[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos((2 * Math.PI * i) / n), y + r * Math.sin((2 * Math.PI * i) / n)]);
export const unit = (a: Pt, b: Pt): Pt => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};
const cross = (a: Pt, b: Pt): number => a[0] * b[1] - a[1] * b[0];
const minus = (a: readonly [number, number], b: readonly [number, number]): Pt => [a[0] - b[0], a[1] - b[1]];

// ------------------------------------------------------------------ the con rod

const BIG_BORE = ROD_SHAPE.big.R - ROD_SHAPE.big.a;
const SMALL_BORE = ROD_SHAPE.small.R - ROD_SHAPE.small.a;
/** Rounded corners between the shank and the eyes (mm); the 3D model has sharp ones. */
const FILLET = { big: 12, small: 8 };
/** The shank's thickness runs out into the eyes over this length (mm). */
const BLEND = 10;

/** The rounded corner (radius r) between an eye at (0, cy), radius R, and the shank's right edge, on the side `up` of the eye. */
function fillet(cy: number, R: number, r: number, up: 1 | -1): Pt[] {
  const { w0, y0, w1, y1 } = ROD_SHAPE.shank;
  const t = unit([w0, y0], [w1, y1]);
  const n: Pt = [t[1], -t[0]]; // out of the shank
  // The corner's centre: r off the edge and R + r from the eye's middle.
  const at = (s: number): Pt => [w0 + t[0] * s + n[0] * r, y0 + t[1] * s + n[1] * r];
  let [lo, hi] = up > 0 ? [cy - y0, y1 - y0] : [0, cy - y0];
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    const p = at(m);
    if (Math.hypot(p[0], p[1] - cy) < R + r === up > 0) lo = m;
    else hi = m;
  }
  const c = at((lo + hi) / 2);
  const a0 = Math.atan2(cy - c[1], -c[0]);
  const a1 = Math.atan2(-n[1], -n[0]);
  let d = a1 - a0;
  d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
  const arc = Array.from({ length: 17 }, (_, i): Pt => [c[0] + r * Math.cos(a0 + (d * i) / 16), c[1] + r * Math.sin(a0 + (d * i) / 16)]);
  return [...arc, [0, arc[16][1]], [0, arc[0][1]]];
}

/** Half the shank's width at y. */
const shankHalf = (y: number): number => {
  const { w0, y0, w1, y1 } = ROD_SHAPE.shank;
  return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
};

function* rodModel(h: number): Generator<void, PlateModel> {
  const { big, small, shank } = ROD_SHAPE;
  const [Rb, Rs] = [big.R + big.a, small.R + small.a];
  const right = [fillet(0, Rb, FILLET.big, 1), fillet(ROD, Rs, FILLET.small, -1)];
  const solids: Pt[][] = [
    circle(0, 0, Rb),
    circle(0, ROD, Rs, 72),
    [[-shank.w0, shank.y0], [shank.w0, shank.y0], [shank.w1, shank.y1], [-shank.w1, shank.y1]],
    ...right,
    ...right.map((p) => p.map(([x, y]): Pt => [-x, y])),
  ];
  const mesh = squareMesh(solids, [circle(0, 0, BIG_BORE), circle(0, ROD, SMALL_BORE, 72)], h);
  yield;
  // The eyes are round in section, thinner towards their edges; the shank is as thick all over.
  const eye = ({ R, a, c }: { R: number; a: number; c: number }, r: number): number => 2 * c * Math.sqrt(Math.max(0.05, 1 - ((r - R) / a) ** 2));
  mesh.depth = Float64Array.from({ length: mesh.tri.length / 3 }, (_, e) => {
    const [i, j, k] = [mesh.tri[3 * e], mesh.tri[3 * e + 1], mesh.tri[3 * e + 2]];
    const x = (mesh.x[i] + mesh.x[j] + mesh.x[k]) / 3;
    const y = (mesh.y[i] + mesh.y[j] + mesh.y[k]) / 3;
    const [rb, rs] = [Math.hypot(x, y), Math.hypot(x, y - ROD)];
    const inShank = y > shank.y0 && y < shank.y1 && Math.abs(x) < shankHalf(y);
    const inEye = rb < Rb ? eye(big, rb) : rs < Rs ? eye(small, rs) : 0;
    if (inShank || !inEye) return shank.depth;
    // The shank's thickness runs out into the eye over a few millimetres, as in a forging: no step in it.
    const off = Math.min(...solids.slice(2).map((q) => (insidePoly(x, y, q) ? 0 : nearestOnPoly(x, y, q).d)));
    return Math.max(inEye, shank.depth * Math.max(0, 1 - off / BLEND));
  });
  return yield* freePlate(mesh, { E: TI64.E, nu: TI64.nu, t: shank.depth });
}

/** 1 N along the rod: pulling at both eyes, or pushing. */
function loadRod(model: PlateModel, pull: boolean): PlateSolution {
  const s = pull ? 1 : -1;
  return loadPlate(model, [...bearing(model.mesh, SMALL_BORE, { at: [0, ROD], f: [0, s] }), ...bearing(model.mesh, BIG_BORE, { at: [0, 0], f: [0, -s] })], 0);
}

/** Highest gas pressure at full throttle (MPa), assumed: at the peak of the torque curve, elsewhere in proportion to the torque. */
const P_MAX = 10;
/** The rod's two loads (N): the pull at the top between the strokes, the push of the burning mixture less the inertia. */
export function rodForces(rpm: number): { pull: number; push: number; gas: number } {
  const w = (rpm * Math.PI) / 30;
  const pull = M_PISTON * (CRANK_R / 1000) * w * w * (1 + LAMBDA);
  const gas = rpm > 0 ? ((P_MAX * torque(rpm)) / M_PEAK) * Math.PI * BORE_R ** 2 : 0;
  return { pull, push: Math.max(0, gas - pull), gas };
}

// ------------------------------------------------------------------ the rocker of the rear shock

const xy = (p: readonly number[]): Pt => [p[0], p[1]];

function* rockerModel(h: number): Generator<void, PlateModel> {
  const pins = [ROCKER.pivot, ROCKER.shock, ROCKER.rod];
  const outline = hullOf(pins.map(([x, y, r]) => [x, y, r] as const)).map((p): Pt => [p.x, p.y]);
  const mesh = squareMesh([outline], pins.map(([x, y, , r]) => circle(x, y, r, 64)), h);
  yield;
  return yield* freePlate(mesh, { E: AL7075.E, nu: AL7075.nu, t: 2 * PLATE });
}

/** The forces on the rocker for 1 N of the shock: the shock's, the tie rod's and the swingarm's pin. */
export const ROCKER_UNIT: { shock: PointForce; rod: PointForce; pivot: PointForce } = (() => {
  const [R, E, D] = [xy(ROCKER.pivot), xy(ROCKER.shock), xy(ROCKER.rod)];
  // The spring pushes the bottom eye down its axis; the tie rod only pulls or pushes along itself.
  const down = unit([SHOCK_TOP.x, SHOCK_TOP.y], [SHOCK_BOTTOM.x, SHOCK_BOTTOM.y]);
  const u = unit(D, xy(ROCKER.anchor));
  const rod = -cross(minus(E, R), down) / cross(minus(D, R), u);
  const f: Pt = [rod * u[0], rod * u[1]];
  return { shock: { at: E, f: down }, rod: { at: D, f }, pivot: { at: R, f: [-down[0] - f[0], -down[1] - f[1]] } };
})();

function loadRocker(model: PlateModel): PlateSolution {
  const { mesh } = model;
  const { shock, rod, pivot } = ROCKER_UNIT;
  return loadPlate(model, [...bearing(mesh, ROCKER.shock[3], shock), ...bearing(mesh, ROCKER.rod[3], rod), ...bearing(mesh, ROCKER.pivot[3], pivot)], 0);
}

/** The forces on the swingarm (both arms together) and the shock that balances them. */
export function armForces(c: StressCase): { axle: PointForce; rocker: PointForce; pivot: PointForce; shock: number; wheel: number } {
  const { Nr, F, chain } = c.forces.accel;
  const wheel = Nr * c.bump;
  // The wheel hands on to its axle what the road and the chain do to it.
  const run = unit([PATH.upR[0], PATH.upR[1]], [PATH.upF[0], PATH.upF[1]]);
  const axle: PointForce = { at: [RW.x, RW.y], f: [F + chain * run[0], wheel + chain * run[1]] };
  // The rocker leans on the arm with what the shock and the tie rod do to it; the moments about the spindle give how much.
  const P: Pt = [PIVOT.x, PIVOT.y];
  const { at, f } = ROCKER_UNIT.pivot;
  const shock = cross(minus(axle.at, P), axle.f) / cross(minus(at, P), f);
  const rocker: PointForce = { at, f: [-f[0] * shock, -f[1] * shock] };
  return { axle, rocker, pivot: { at: P, f: [-axle.f[0] - rocker.f[0], -axle.f[1] - rocker.f[1]] }, shock, wheel };
}

// ------------------------------------------------------------------ strips: the swingarm and the fork's tubes

/** Sections of the arm between two of its stations (swingarm.ts). */
const ARM_FINE = 4;

/** Width across the bike of a rounded box, h high and w wide, at y from its middle. */
function boxWidth(h: number, w: number, y: number): number {
  const v = Math.abs(y) / (h / 2);
  if (v >= 1) return 0;
  const k = v <= 1 - CORNER ? 1 : 1 - CORNER + CORNER * Math.sqrt(1 - ((v - 1 + CORNER) / CORNER) ** 2);
  return w * k;
}

const ARM_STRIP: Strip & { h: number[]; w: number[] } = (() => {
  const st = armStations(1);
  const up = st.map((_, i): Pt => {
    const u = unit([st[Math.max(0, i - 1)].x, st[Math.max(0, i - 1)].y], [st[Math.min(st.length - 1, i + 1)].x, st[Math.min(st.length - 1, i + 1)].y]);
    return [-u[1], u[0]];
  });
  const n = (st.length - 1) * ARM_FINE;
  const h: number[] = [];
  const w: number[] = [];
  const sections = Array.from({ length: n + 1 }, (_, k) => {
    const i = Math.min(st.length - 2, Math.floor(k / ARM_FINE));
    const t = k / ARM_FINE - i;
    const mix = (a: number, b: number): number => a + (b - a) * t;
    const [a, b] = [st[i], st[i + 1]];
    h.push(mix(a.h, b.h));
    w.push(mix(a.w, b.w));
    const [x, y] = [mix(a.x, b.x), mix(a.y, b.y)];
    const [ux, uy] = [(mix(up[i][0], up[i + 1][0]) * h[k]) / 2, (mix(up[i][1], up[i + 1][1]) * h[k]) / 2];
    return { from: [x - ux, y - uy] as Pt, to: [x + ux, y + uy] as Pt };
  });
  // Two layers in each skin, twelve between them.
  const skin = WALL.arm / 75;
  const lines = [0, skin / 2, ...Array.from({ length: 13 }, (_, j) => skin + ((1 - 2 * skin) * j) / 12), 1 - skin / 2, 1];
  return {
    sections,
    lines,
    h,
    w,
    depth(i, a, b, [x, y]) {
      const hh = (h[i - 0.5] + h[i + 0.5]) / 2;
      const ww = (w[i - 0.5] + w[i + 0.5]) / 2;
      // Solid where the axle goes through and round the spindle.
      const solid = Math.hypot(x - RW.x, y - RW.y) < 24 || Math.hypot(x - PIVOT.x, y - PIVOT.y) < 28;
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        const q = (a + ((b - a) * (k + 0.5)) / 8 - 0.5) * hh;
        sum += boxWidth(hh, ww, q) - (solid ? 0 : boxWidth(hh - 2 * WALL.arm, ww - 2 * WALL.arm, q));
      }
      return (2 * sum) / 8;
    },
  };
})();

export const tubeStrip = (y0: number, y1: number, R: (y: number) => number, r: number, n = 18): Strip => {
  const count = Math.round((y1 - y0) / 3.5);
  const ys = Array.from({ length: count + 1 }, (_, i) => y0 + ((y1 - y0) * i) / count);
  return {
    sections: ys.map((y) => ({ from: [-R(y), y] as Pt, to: [R(y), y] as Pt })),
    // Closer together towards the edges, where the tube's section is thickest and the stress highest.
    lines: Array.from({ length: n + 1 }, (_, j) => (1 - Math.cos((Math.PI * j) / n)) / 2),
    depth(i, a, b) {
      const q = R((ys[i - 0.5] + ys[i + 0.5]) / 2);
      return tubeDepth(q, r, (2 * a - 1) * q, (2 * b - 1) * q);
    },
  };
};
/** The bushes the inner tube slides on: the lower one in the outer tube's mouth, the upper one on the tube's end. */
export const BUSH = { low: OUTER_BOTTOM + 14, high: OUTER_BOTTOM + 144, half: 8 };
const INNER_TOP = BUSH.high + BUSH.half;
/** The outer tube is thicker round its mouth (fork.ts). */
const outerR = (y: number): number => R_OUTER + 2 * Math.min(1, Math.max(0, (OUTER_BOTTOM + 40 - y) / 6));
/** The foot holds the end of the inner tube over this length (mm). */
const SEAT = 40;
const INNER_STRIP = tubeStrip(FOOT_TOP - SEAT, INNER_TOP, () => R_INNER, R_INNER - WALL.inner);
const OUTER_STRIP = tubeStrip(OUTER_BOTTOM, TOP, outerR, R_OUTER - WALL.outer);

export function* stripModel(strip: Strip, metal: Metal): Generator<void, PlateModel> {
  const mesh = stripMesh(strip);
  yield;
  return yield* freePlate(mesh, { E: metal.E, nu: metal.nu, t: 1 });
}

/** Stress along a strip in one of its layers, at the middle of each cell: finite elements, and beam theory for `forces`. */
export function alongStrip(strip: Strip, mesh: PlateSolution['mesh'], fem: FemResult, forces: PointForce[], layer: number): { at: Pt[]; fem: number[]; beam: number[] } {
  const nj = strip.lines.length - 1;
  const out = { at: [] as Pt[], fem: [] as number[], beam: [] as number[] };
  // Where along the strip each force goes in: the section nearest to it.
  const mids = strip.sections.map(({ from, to }): Pt => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
  const enters = forces.map(({ at }) => mids.reduce((b, m, i) => (Math.hypot(m[0] - at[0], m[1] - at[1]) < Math.hypot(mids[b][0] - at[0], mids[b][1] - at[1]) ? i : b), 0));
  for (let i = 0; i + 1 < strip.sections.length; i++) {
    const c: Pt = [(mids[i][0] + mids[i + 1][0]) / 2, (mids[i][1] + mids[i + 1][1]) / 2];
    const t = unit(mids[i], mids[i + 1]);
    const h = [i, i + 1].reduce((s, k) => s + Math.hypot(...minus(strip.sections[k].to, strip.sections[k].from)) / 2, 0);
    // The section: area and second moment of area, layer by layer.
    let [A, I] = [0, 0];
    let y = 0;
    for (let j = 0; j < nj; j++) {
      const [a, b] = [strip.lines[j], strip.lines[j + 1]];
      const d = mesh.depth![2 * (i * nj + j)] * (b - a) * h;
      const q = ((a + b) / 2 - 0.5) * h;
      A += d;
      I += d * (q * q + ((b - a) * h) ** 2 / 12);
      if (j === layer) y = q;
    }
    // What the forces before the section do to it.
    let [N, M] = [0, 0];
    forces.forEach(({ at, f }, k) => {
      if (enters[k] > i) return;
      N -= f[0] * t[0] + f[1] * t[1];
      M -= cross(minus(at, c), f);
    });
    // (y counts from `from` to `to`; which way that is from the strip's direction decides the sign.)
    const side = Math.sign(cross(t, minus(strip.sections[i].to, strip.sections[i].from)));
    out.beam.push(N / A - (side * M * y) / I);
    const along = [0, 1].reduce((s, k) => {
      const e = 2 * (i * nj + layer) + k;
      return s + (fem.sx[e] * t[0] ** 2 + fem.sy[e] * t[1] ** 2 + 2 * fem.txy[e] * t[0] * t[1]) / 2;
    }, 0);
    out.fem.push(along);
    const v = (strip.lines[layer] + strip.lines[layer + 1]) / 2;
    out.at.push([strip.sections[i].from[0] * (1 - v) + strip.sections[i].to[0] * v, strip.sections[i].from[1] * (1 - v) + strip.sections[i].to[1] * v]);
  }
  return out;
}

const near = (p: Pt, r: number) => (x: number, y: number): boolean => Math.hypot(x - p[0], y - p[1]) <= r;
export const band = (y: number, half: number) => (_x: number, q: number): boolean => Math.abs(q - y) <= half;

function loadArm(model: PlateModel, { axle, rocker, pivot }: ReturnType<typeof armForces>): PlateSolution {
  const { mesh } = model;
  return loadPlate(model, [...spread(mesh, near(axle.at, 17), axle), ...spread(mesh, near(rocker.at, 18), rocker), ...spread(mesh, near(pivot.at, 17), pivot)], 0);
}

/** The forces on the two tubes of one leg (leg frame, x from the leg's own middle line) under braking. */
export function legForces(c: StressCase): { inner: PointForce[]; outer: PointForce[] } {
  const { Bf, Nf } = c.forces.brake;
  const rake = (RAKE_DEG * Math.PI) / 180;
  const toLeg = (x: number, y: number): Pt => [x * Math.cos(rake) + y * Math.sin(rake), -x * Math.sin(rake) + y * Math.cos(rake)];
  // Wheel, disc and caliper hand the road's force on to the foot: the same as if it worked there from the road.
  const patch = toLeg(0, -F_TYRE);
  const f = toLeg(-Bf / 2, Nf / 2);
  const at: Pt = [patch[0] - LEG_X, patch[1]];
  // The bushes push square to the tube only; along it the spring and the oil hold it, at its top end.
  const m = cross(at, f);
  const high = (m + BUSH.low * f[0]) / (BUSH.high - BUSH.low);
  const low = -f[0] - high;
  const inner: PointForce[] = [{ at, f }, { at: [0, BUSH.low], f: [low, 0] }, { at: [0, BUSH.high], f: [high, 0] }, { at: [0, INNER_TOP - 4], f: [0, -f[1]] }];
  // The outer tube takes the bushes the other way round, the spring at its cap; the clamps hold it.
  const [c1, c2] = [(CLAMP[0] + CLAMP[1]) / 2, TOP - 13];
  const turn = BUSH.low * low + BUSH.high * high; // = −Σ of the bushes' moments on the outer tube, over x
  const top = (-turn + c1 * (low + high)) / (c1 - c2);
  const bottom = low + high - top;
  const outer: PointForce[] = [
    { at: [0, BUSH.low], f: [-low, 0] },
    { at: [0, BUSH.high], f: [-high, 0] },
    { at: [0, c1], f: [bottom, -f[1]] },
    { at: [0, c2], f: [top, 0] },
    { at: [0, TOP - 4], f: [0, f[1]] },
  ];
  return { inner, outer };
}

function loadLeg(inner: PlateModel, outer: PlateModel, f: ReturnType<typeof legForces>): { inner: PlateSolution; outer: PlateSolution } {
  const [foot, b1, b2, spring] = f.inner;
  const [o1, o2, c1, c2, cap] = f.outer;
  const half = (CLAMP[1] - CLAMP[0]) / 2;
  return {
    inner: loadPlate(inner, [...spread(inner.mesh, (_x, y) => y <= FOOT_TOP, foot), ...[b1, b2].flatMap((q) => spread(inner.mesh, band(q.at[1], BUSH.half), q)), ...spread(inner.mesh, band(spring.at[1], 5), spring)], 0),
    outer: loadPlate(outer, [...[o1, o2].flatMap((q) => spread(outer.mesh, band(q.at[1], BUSH.half), q)), ...spread(outer.mesh, band(c1.at[1], half), c1), ...spread(outer.mesh, band(c2.at[1], 13), c2), ...spread(outer.mesh, band(cap.at[1], 5), cap)], 0),
  };
}

// ------------------------------------------------------------------ the models, worked out once

const ROD_H = [3, 2.2, 1.5, 1.1];
const ROCKER_H = [2.4, 1.7, 1.2, 0.85];
const SHOWN = 2;
const rodSteps = rodModel(ROD_H[SHOWN]);
const rockerSteps = rockerModel(ROCKER_H[SHOWN]);
const armSteps = stripModel(ARM_STRIP, AL6082);
const innerSteps = stripModel(INNER_STRIP, CRMO);
const outerSteps = stripModel(OUTER_STRIP, AL7075);
export const PART_STEPS = [rodSteps, rockerSteps, armSteps, innerSteps, outerSteps];

let rod: { pull: PlateSolution; push: PlateSolution } | null = null;
export const rodSolution = (): { pull: PlateSolution; push: PlateSolution } => (rod ??= { pull: loadRod(modelOf(rodSteps), true), push: loadRod(modelOf(rodSteps), false) });
let rocker: PlateSolution | null = null;
export const rockerSolution = (): PlateSolution => (rocker ??= loadRocker(modelOf(rockerSteps)));
export const armSolution = (c: StressCase): PlateSolution => loadArm(modelOf(armSteps), armForces(c));
export const legSolution = (c: StressCase): { inner: PlateSolution; outer: PlateSolution } => loadLeg(modelOf(innerSteps), modelOf(outerSteps), legForces(c));
export { ARM_STRIP, INNER_STRIP, OUTER_STRIP };

/** Peaks per 1 N on four meshes each (a test works them out again, `solvePartStudy`). */
export const PART_CONVERGENCE: { rod: Convergence; rocker: Convergence } = {
  rod: { title: L('Мотовилка (дърпане)', 'Con rod (pull)'), elements: [677, 1256, 2728, 5028], peak: [0.0199827138, 0.0186354371, 0.0244805167, 0.0241854098], shown: SHOWN },
  rocker: { title: L('Коромисло', 'Rocker'), elements: [784, 1569, 3150, 6251], peak: [0.0496259633, 0.0527032993, 0.0575631165, 0.0578257261], shown: SHOWN },
};
export function solvePartStudy(): Record<'rod' | 'rocker', { elements: number[]; peak: number[] }> {
  const of = (r: PlateSolution[]): { elements: number[]; peak: number[] } => ({ elements: r.map((s) => s.mesh.tri.length / 3), peak: r.map((s) => s.peak) });
  return { rod: of(ROD_H.map((h) => loadRod(modelOf(rodModel(h)), true))), rocker: of(ROCKER_H.map((h) => loadRocker(modelOf(rockerModel(h))))) };
}
export const study = (c: Convergence, scale: number): StressPlot => convergencePlot(L('Сходимост на мрежата', 'Mesh convergence'), () => [{ ...c, peak: c.peak.map((p) => p * scale) }]);

// ------------------------------------------------------------------ what the panel shows

const times = (list: PointForce[], k: number): PointForce[] => list.map(({ at, f }) => ({ at, f: [f[0] * k, f[1] * k] }));
const mm = (p: Vec3): Pt => [p[0] / S, p[1] / S];

export function conRod(c: StressCase): StressResult {
  const { pull, push } = rodSolution();
  const F = rodForces(c.rpm);
  const [a, b] = [pull.peak * F.pull, push.peak * F.push];
  const at = locator(pull.mesh);
  const theta = c.angles.crank ?? 0;
  const places = CYLS.map((_, i) => rodPlace(i, theta));
  const field: StressField = {
    partId: 'pistons',
    allowable: TI64.Rp / S_REQ,
    stress: (p) => {
      const [x, y] = mm(p);
      const r = places.find((q) => Math.abs(p[2] / S - q.z) < ROD_SHAPE.shank.depth / 2 + 0.5);
      if (!r) return 0;
      // Into the rod's own frame: from the crank pin towards the piston pin.
      const u = unit(r.pin, r.top);
      const [dx, dy] = [x - r.pin[0], y - r.pin[1]];
      const [px, py] = [dx * u[1] - dy * u[0], dx * u[0] + dy * u[1]];
      return Math.max((at(px, py, pull.fem.nodalVm) ?? 0) * F.pull, (at(px, py, push.fem.nodalVm) ?? 0) * F.push);
    },
  };
  const rot = -Math.PI / 2;
  const arrows = (s: 1 | -1): PointForce[] => [{ at: [0, ROD + (s > 0 ? SMALL_BORE : -SMALL_BORE)], f: [0, s] }, { at: [0, s > 0 ? -BIG_BORE : BIG_BORE], f: [0, -s] }];
  const warnings: LabWarning[] = [
    BALANCE,
    {
      level: 'info',
      text: L(
        'Цветовете върху модела са по-голямото от двете напрежения – от дърпането и от натиска: при всеки оборот мотовилката минава и през двете. Преходите към главите са заоблени (12 и 8 mm), както при истинска мотовилка.',
        'The colours on the model are the larger of the two stresses, from the pull and from the push: the rod goes through both. The corners at the eyes are rounded (12 and 8 mm), as on a real rod.',
      ),
    },
  ];
  if (F.push <= 0) warnings.push({ level: 'info', text: L('При тези обороти инерцията надвива налягането на газа в горната мъртва точка: мотовилката само се дърпа.', 'At this speed the inertia beats the gas pressure at the top dead centre: the rod is only pulled.') });
  return {
    fields: [field],
    checks: [
      check(TI64, L('Мотовилка – дърпане от буталото', 'Con rod – pulled by the piston'), a, L('Най-голямото напрежение е в малката глава: пръстенът се огъва около буталния болт. Расте с квадрата на оборотите.', 'The highest stress is in the small end: the ring bends round the piston pin. It grows with the square of the engine speed.')),
      check(TI64, L('Мотовилка – натиск при изгарянето', 'Con rod – pushed by the burning mixture'), b, L('Приема се 100 bar върху буталото при най-големия въртящ момент; инерцията поема част от силата.', 'With 100 bar on the piston at the peak torque, assumed; the inertia takes part of the force.')),
    ],
    plots: [
      contourPlot(L('Дърпане', 'Pull'), () => ({ sol: pull, scale: F.pull, rot, arrows: arrows(1), title: L('Мотовилка, дърпане: σ по фон Мизес', 'Con rod, pull: von Mises σ') })),
      contourPlot(L('Натиск', 'Push'), () => ({ sol: push, scale: F.push, rot, arrows: arrows(-1), title: L('Мотовилка, натиск: σ по фон Мизес', 'Con rod, push: von Mises σ') })),
      deformedPlot(L('Деформация', 'Deformation'), () => ({ sol: pull, scale: F.pull, rot, title: L('Мотовилка, дърпане: деформирана форма', 'Con rod, pull: deformed shape') })),
      study(PART_CONVERGENCE.rod, F.pull),
    ],
    values: [
      { label: L('Обороти на двигателя', 'Engine speed'), value: `${Math.round(c.rpm)} min⁻¹` },
      { label: L('Маса, която се движи с буталото', 'Mass moving with the piston'), value: `${nb(M_PISTON * 1000)} g` },
      { label: L('Дърпане в горната мъртва точка', 'Pull at the top dead centre'), value: kN(F.pull) },
      { label: L('Сила на газа върху буталото', 'Gas force on the piston'), value: kN(F.gas) },
      { label: L('Натиск върху мотовилката', 'Push on the rod'), value: kN(F.push) },
      size(ELEMENTS, pull),
      material(TI64),
    ],
    warnings,
  };
}

export function shockRocker(c: StressCase): StressResult {
  const sol = rockerSolution();
  const F = armForces(c);
  const at = locator(sol.mesh);
  const peak = sol.peak * F.shock;
  const outer = ROCKER_GAP + PLATE + 0.3;
  const list = (): PointForce[] => times([ROCKER_UNIT.shock, ROCKER_UNIT.rod, ROCKER_UNIT.pivot], F.shock);
  return {
    fields: [
      {
        partId: 'shock',
        allowable: AL7075.Rp / S_REQ,
        stress: (p) => {
          const z = Math.abs(p[2] / S - SHOCK_BOTTOM.z);
          if (z < ROCKER_GAP - 0.3 || z > outer) return 0;
          return (at(...mm(p), sol.fem.nodalVm) ?? 0) * F.shock;
        },
      },
    ],
    checks: [check(AL7075, L('Коромисло на амортисьора', 'Rocker of the shock'), peak, L('Най-голямото напрежение е до отвор: силата влиза през болта и опъва тясната ивица край него.', 'The highest stress is beside a hole: the force comes in through the pin and pulls the narrow strip round it.'))],
    plots: [
      contourPlot(L('Напрежение', 'Stress'), () => ({ sol, scale: F.shock, arrows: list(), title: L('Коромисло: σ по фон Мизес', 'Rocker: von Mises σ') })),
      deformedPlot(L('Деформация', 'Deformation'), () => ({ sol, scale: F.shock, title: L('Коромисло: деформирана форма', 'Rocker: deformed shape') })),
      study(PART_CONVERGENCE.rocker, F.shock),
    ],
    values: [
      { label: L('Товар на задното колело', 'Load on the rear wheel'), value: kN(F.wheel) },
      { label: L('Сила на амортисьора', 'Force of the shock'), value: kN(F.shock) },
      { label: L('Сила в тягата', 'Force in the tie rod'), value: kN(Math.hypot(...ROCKER_UNIT.rod.f) * F.shock) },
      { label: L('Сила върху болта в махалото', 'Force on the pin in the swingarm'), value: kN(Math.hypot(...F.rocker.f)) },
      { label: L('Дебелина на двете плочи', 'Thickness of the two plates'), value: `2 × ${PLATE} mm` },
      size(ELEMENTS, sol),
      material(AL7075),
    ],
    warnings: [BALANCE],
  };
}

export const FEM_C = '#ff9f43';
export const BEAM_C = '#3d8bff';
export const THEORY = L('гредова теория', 'beam theory');
export const FEM = L('крайни елементи', 'finite elements');

export function swingarm(c: StressCase): StressResult {
  const F = armForces(c);
  const sol = armSolution(c);
  const at = locator(sol.mesh);
  const list = [F.axle, F.rocker, F.pivot];
  const top = ARM_STRIP.lines.length - 2;
  return {
    fields: [
      {
        partId: 'swingarm',
        allowable: AL6082.Rp / S_REQ,
        stress: (p) => {
          const z = Math.abs(p[2] / S);
          return z < 88 || z > 187 ? 0 : (at(...mm(p), sol.fem.nodalVm) ?? 0);
        },
      },
    ],
    checks: [check(AL6082, L('Махало', 'Swingarm'), sol.peak, L('Махалото се огъва като греда: най-много там, където коромислото на амортисьора го подпира.', 'The swingarm bends like a beam: most where the rocker of the shock holds it up.'))],
    plots: [
      contourPlot(L('Напрежение', 'Stress'), () => ({ sol, scale: 1, arrows: list, title: L('Махало отстрани: σ по фон Мизес', 'Swingarm from the side: von Mises σ') })),
      deformedPlot(L('Деформация', 'Deformation'), () => ({ sol, scale: 1, title: L('Махало: деформирана форма', 'Swingarm: deformed shape') })),
      beamPlot(L('Сравнение с греда', 'Against a beam'), L('Напрежение по горния ръб на махалото', 'Stress along the top edge of the swingarm'), L('mm от задната ос напред', 'mm forward of the rear axle'), () => {
        const s = alongStrip(ARM_STRIP, sol.mesh, sol.fem, list, top);
        return [
          { label: THEORY, colour: BEAM_C, points: s.at.map((p, i) => [p[0], s.beam[i]]) },
          { label: FEM, colour: FEM_C, dots: true, points: s.at.map((p, i): [number, number] => [p[0], s.fem[i]]).filter((_, i) => i % 3 === 0) },
        ];
      }),
    ],
    values: [
      { label: L('Товар на задното колело', 'Load on the rear wheel'), value: kN(F.wheel) },
      { label: L('Теглеща сила на гумата', 'Tractive force of the tyre'), value: kN(c.forces.accel.F) },
      { label: L('Опън на веригата', 'Chain pull'), value: kN(c.forces.accel.chain) },
      { label: L('Сила на коромислото', 'Force of the rocker'), value: kN(Math.hypot(...F.rocker.f)) },
      { label: L('Сила в оста на махалото', 'Force in the spindle'), value: kN(Math.hypot(...F.pivot.f)) },
      { label: L('Стена на кутията (прието)', 'Wall of the box (assumed)'), value: `${WALL.arm} mm` },
      size(ELEMENTS, sol),
      material(AL6082),
    ],
    warnings: [
      BALANCE,
      {
        level: 'info',
        text: L(
          'Двете рамена работят заедно, в изглед отстрани; усукването от веригата (отляво) не е включено. Дебелината на всеки елемент е материалът напреки на мотора в кухото сечение, затова моделът се огъва като истинската кутия.',
          'Both arms work together, seen from the side; the twist by the chain (on the left) is left out. The thickness of each element is the material across the bike in the hollow section, so the model bends like the real box.',
        ),
      },
    ],
  };
}

/** From the model into the fork's leg frame (mm). */
export const INVERSE = (() => {
  const a = (RAKE_DEG * Math.PI) / 180;
  return (p: Vec3): [number, number, number] => {
    const [x, y] = [p[0] / S - FW.x, p[1] / S - FW.y];
    return [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a), p[2] / S];
  };
})();

export function forkLeg(c: StressCase): StressResult {
  const F = legForces(c);
  const { inner, outer } = legSolution(c);
  const [atIn, atOut] = [locator(inner.mesh), locator(outer.mesh)];
  const rot = -Math.PI / 2;
  const edge = (strip: Strip, sol: PlateSolution, list: PointForce[], dx: number) => {
    const s = alongStrip(strip, sol.mesh, sol.fem, list, dx);
    return { beam: s.at.map((p, i): [number, number] => [p[1], s.beam[i]]), fem: s.at.map((p, i): [number, number] => [p[1], s.fem[i]]).filter((_, i) => i % 3 === 0) };
  };
  return {
    fields: [
      {
        partId: 'fork',
        // (The colours are shares of what each tube may carry: the inner one is steel.)
        allowable: AL7075.Rp / S_REQ,
        stress: (p) => {
          const [lx, y, lz] = INVERSE(p);
          const x = lx - LEG_X;
          const r = Math.hypot(x, Math.abs(lz) - LEG_Z);
          if (y > FOOT_TOP + 7 && y < OUTER_BOTTOM && r < R_INNER + 0.6 && r > R_INNER - 1.5) return ((atIn(x, y, inner.fem.nodalVm) ?? 0) * AL7075.Rp) / CRMO.Rp;
          if (y >= OUTER_BOTTOM && y <= TOP && r > R_OUTER - 1.5 && r < outerR(y) + 0.6) return atOut(x, y, outer.fem.nodalVm) ?? 0;
          return 0;
        },
      },
    ],
    checks: [
      check(AL7075, L('Вилка – външна тръба', 'Fork – outer tube'), outer.peak, L('Огъва се най-много при долната скоба.', 'It bends most at the lower clamp.')),
      check(CRMO, L('Вилка – вътрешна тръба', 'Fork – inner tube'), inner.peak, L('Огъва се най-много при долната втулка, където влиза във външната тръба.', 'It bends most at the lower bush, where it goes into the outer tube.')),
    ],
    plots: [
      contourPlot(L('Външна тръба', 'Outer tube'), () => ({ sol: outer, scale: 1, rot, arrows: F.outer, title: L('Външна тръба: σ по фон Мизес', 'Outer tube: von Mises σ') })),
      contourPlot(L('Вътрешна тръба', 'Inner tube'), () => ({ sol: inner, scale: 1, rot, arrows: F.inner.slice(1), title: L('Вътрешна тръба: σ по фон Мизес', 'Inner tube: von Mises σ') })),
      deformedPlot(L('Деформация', 'Deformation'), () => ({ sol: outer, scale: 1, rot, title: L('Външна тръба: деформирана форма', 'Outer tube: deformed shape') })),
      beamPlot(L('Сравнение с греда', 'Against a beam'), L('Напрежение по предния ръб на тръбите', 'Stress along the front edge of the tubes'), L('mm от предната ос нагоре по крака', 'mm up the leg from the front axle'), () => {
        const [i, o] = [edge(INNER_STRIP, inner, F.inner, INNER_STRIP.lines.length - 2), edge(OUTER_STRIP, outer, F.outer, OUTER_STRIP.lines.length - 2)];
        return [
          { label: L('вътрешна', 'inner'), colour: '#2fbf71', points: i.beam },
          { label: L('външна', 'outer'), colour: BEAM_C, points: o.beam },
          { label: FEM, colour: FEM_C, dots: true, points: [...i.fem, ...o.fem] },
        ];
      }),
    ],
    values: [
      { label: L('Спирачна сила на предната гума', 'Braking force at the front tyre'), value: kN(c.forces.brake.Bf) },
      { label: L('Товар на предното колело', 'Load on the front wheel'), value: kN(c.forces.brake.Nf) },
      { label: L('Сила в долната втулка', 'Force in the lower bush'), value: kN(Math.abs(F.inner[1].f[0])) },
      { label: L('Сила в долната скоба', 'Force in the lower clamp'), value: kN(Math.abs(F.outer[2].f[0])) },
      { label: L('Стена: външна / вътрешна (прието)', 'Wall: outer / inner (assumed)'), value: `${nb(WALL.outer, 1)} / ${nb(WALL.inner, 1)} mm` },
      size(L('Външна тръба: елементи / възли', 'Outer tube: elements / nodes'), outer),
      size(L('Вътрешна тръба: елементи / възли', 'Inner tube: elements / nodes'), inner),
      material(AL7075),
      { label: L('Материал на вътрешната тръба', 'Material of the inner tube'), value: `${CRMO.name}: Rp0,2 = ${CRMO.Rp} MPa` },
    ],
    warnings: [
      BALANCE,
      {
        level: 'info',
        text: L(
          'Един крак носи половината от силите на колелото, с вилка в покой (неразтегната и несвита). Двете тръби са от различен метал, затова цветът върху модела е делът от допустимото за всяка; истинските MPa на вътрешната са в графиките.',
          'One leg carries half of the wheel’s forces, with the fork where it stands at rest. The two tubes are of different metals, so the colour on the model is the share of what each may carry; the true MPa of the inner one are in the plots.',
        ),
      },
    ],
  };
}

