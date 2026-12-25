/**
 * Six more of the bike's parts under finite elements (the FEA panel, stress.ts), free bodies like those of stressParts.ts:
 *
 *  - the crankshaft (nitrided steel): one throw in the plane of its crank pin, a con rod pressing on the pin, the main
 *    bearings either side holding; journals and pin as thick as their round section, the webs as wide as they are;
 *  - a front brake disc's steel ring: the pads drag on it, the ten bobbins hold it by their round slots;
 *  - a front caliper, cut along the radius: the pistons press the halves apart, the bridges over the disc hold them;
 *  - the top triple clamp, seen from above: the fork legs push on it, the steering stem holds it;
 *  - a handlebar under the rider's arms, and the rear axle under the chain and the wheel: round tubes, as strips.
 *
 * Assumed: the bores of bar, axle and stem, the places of the wheel bearings, the rider's mass. Units: mm, N, MPa.
 */
import type { LText, LabWarning, StressResult, Vec3 } from '../../core/types';
import { ANGLE, CALIPER, DISC_HALF, ROTOR, CARRIER } from './brakes';
import { CHAIN_Z, PATH } from './chain';
import { BAR_SHAPE, barFrame } from './clipOn';
import { CRANK_R, CRANK_SHAPE, CYLS, PINS, ROD_SHAPE } from './engine';
import { contourPlot, deformedPlot, loadPlate, locator, modelOf, plateMesh, squareMesh, type Convergence, type PlateModel, type PlateSolution, type Pt } from './fea';
import { beamPlot, bearing, freePlate, resultant, seenFrom, spread, type PointForce } from './feaBodies';
import { topPlate } from './fork';
import { DISC_Z } from './glb';
import { FW, F_TYRE, RW, S } from './params';
import { G } from './physics';
import { BRAKE } from './physicsMore';
import {
  AL7075,
  BALANCE,
  BEAM_C,
  CRMO,
  ELEMENTS,
  FEM,
  FEM_C,
  INVERSE,
  S_REQ,
  THEORY,
  alongStrip,
  band,
  check,
  circle,
  kN,
  legForces,
  material,
  nb,
  rodForces,
  size,
  stripModel,
  study,
  tubeStrip,
  unit,
  type Metal,
  type StressCase,
} from './stressParts';
import { R_AXLE, Z_REAR } from './swingarm';

const L = (bg: string, en: string): LText => ({ bg, en });
const info = (bg: string, en: string): LabWarning => ({ level: 'info', text: L(bg, en) });
/** Nitrided steel of racing crankshafts. */
const CRANK_STEEL: Metal = { name: '32CrMoV13', E: 210000, nu: 0.3, Rp: 1050 };
const DISC_STEEL: Metal = { name: 'X20Cr13', E: 215000, nu: 0.3, Rp: 600 };
const AL6082: Metal = { name: '6082-T6', E: 70000, nu: 0.33, Rp: 260 };

const STRESS = L('Напрежение', 'Stress');
const DEFORMED = L('Деформация', 'Deformation');
const AGAINST = L('Сравнение с греда', 'Against a beam');
const allowable = (m: Metal): number => m.Rp / S_REQ;
const times = (list: PointForce[], k: number): PointForce[] => list.map(({ at, f }) => ({ at, f: [f[0] * k, f[1] * k] }));
const turned = (x: number, y: number, a: number): Pt => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const rect = (x0: number, x1: number, y0: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const inside = (x0: number, x1: number, y0: number, y1: number) => (x: number, y: number): boolean => x >= x0 && x <= x1 && y >= y0 && y <= y1;
/** The rounding (radius r) of an inner corner at c, its two walls running towards sx along x and sy along y. */
const rounding = (c: Pt, sx: 1 | -1, sy: 1 | -1, r: number): Pt[] => {
  const arc = Array.from({ length: 9 }, (_, i): Pt => {
    const a = (Math.PI / 2) * (i / 8);
    return [c[0] + sx * r * (1 - Math.sin(a)), c[1] + sy * r * (1 - Math.cos(a))];
  });
  // (A little into the walls, so that no edge is left between.)
  return [[c[0] - sx * 0.6, c[1] - sy * 0.6], [c[0] + sx * r, c[1] - sy * 0.6], ...arc, [c[0] - sx * 0.6, c[1] + sy * r]];
};
/** Sets the thickness of every element from the place of its middle. */
function thick(mesh: PlateSolution['mesh'], of: (x: number, y: number) => number): void {
  const { x, y, tri } = mesh;
  mesh.depth = Float64Array.from({ length: tri.length / 3 }, (_, e) => {
    const [i, j, k] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
    return of((x[i] + x[j] + x[k]) / 3, (y[i] + y[j] + y[k]) / 3);
  });
}
const chord = (R: number, d: number): number => 2 * Math.sqrt(Math.max(0, R * R - d * d));

// ------------------------------------------------------------------ the crankshaft

/** The throw's middle across the bike; the mesh is that of the left throw, the right one is its mirror image. */
const THROW = PINS.A.z;
const FILLET = 3;
const [WEB_IN, WEB_OUT] = CRANK_SHAPE.web;
const [LEFT, MIDDLE] = CRANK_SHAPE.journals;

/** Width of a web across the plane of the throw, at q from the crank's axis towards the pin. */
function webWidth(q: number): number {
  const { cw, cwHalf, lobe } = CRANK_SHAPE;
  const [q0, w0] = [-cw * Math.cos(cwHalf), cw * Math.sin(cwHalf)];
  if (q < q0) return chord(cw, q);
  if (q > CRANK_R) return chord(lobe, q - CRANK_R);
  return 2 * (w0 + ((lobe - w0) * (q - q0)) / (CRANK_R - q0));
}

function* crankModel(h: number): Generator<void, PlateModel> {
  const { main, pin, lobe, cw } = CRANK_SHAPE;
  const webs = [-1, 1].map((s): [number, number] => (s < 0 ? [THROW - WEB_OUT, THROW - WEB_IN] : [THROW + WEB_IN, THROW + WEB_OUT]));
  const [w1, w2] = webs;
  const solids: Pt[][] = [
    rect(LEFT[0], w1[0] + 3, -main, main),
    rect(w2[1] - 3, MIDDLE[1], -main, main),
    ...webs.map(([a, b]) => rect(a, b, -cw, CRANK_R + lobe)),
    rect(w1[1] - 3, w2[0] + 3, CRANK_R - pin, CRANK_R + pin),
  ];
  // The rolled fillets of the journals and the pin (the 3D model has sharp corners).
  for (const s of [-1, 1] as const) {
    solids.push(rounding([w1[0], s * main], -1, s, FILLET), rounding([w2[1], s * main], 1, s, FILLET));
    solids.push(rounding([w1[1], CRANK_R + s * pin], 1, s, FILLET), rounding([w2[0], CRANK_R + s * pin], -1, s, FILLET));
  }
  const mesh = squareMesh(solids, [], h);
  yield;
  const inWeb = (z: number): boolean => webs.some(([a, b]) => z > a && z < b);
  thick(mesh, (z, q) => {
    if (inWeb(z)) return Math.max(6, webWidth(q));
    const [R, d] = z > w1[1] && z < w2[0] ? [pin, q - CRANK_R] : [main, q];
    // (In a fillet the round is as much bigger as the point lies outside it.)
    return Math.max(chord(R, d), chord(R, R - 0.6));
  });
  return yield* freePlate(mesh, { E: CRANK_STEEL.E, nu: CRANK_STEEL.nu, t: 2 * main });
}

/** 1 N of the outer con rod towards the crank's axis, and what the two main bearings give back. */
export const CRANK_UNIT: PointForce[] = (() => {
  const z = CYLS.find((c) => c.pin === 'A')!.z;
  const [a, b] = [LEFT, MIDDLE].map(([p, q]) => (p + q) / 2);
  const right = (z - a) / (b - a);
  return [{ at: [z, CRANK_R], f: [0, -1] }, { at: [a, 0], f: [0, 1 - right] }, { at: [b, 0], f: [0, right] }];
})();

function loadCrank(model: PlateModel): PlateSolution {
  const { mesh } = model;
  const [rod, a, b] = CRANK_UNIT;
  const half = ROD_SHAPE.shank.depth / 2;
  const { main, pin } = CRANK_SHAPE;
  return loadPlate(
    model,
    [
      ...spread(mesh, inside(rod.at[0] - half, rod.at[0] + half, CRANK_R - pin, CRANK_R + pin), rod),
      ...spread(mesh, inside(LEFT[0] + 3, LEFT[1] - FILLET - 1, -main, main), a),
      ...spread(mesh, inside(MIDDLE[0] + FILLET + 1, MIDDLE[1] - 3, -main, main), b),
    ],
    0,
  );
}

// ------------------------------------------------------------------ the steel ring of a front disc

function* ringModel(h: number): Generator<void, PlateModel> {
  const holes = ROTOR.holes.map(([r, a]) => circle(r * Math.cos(a), r * Math.sin(a), ROTOR.hole, 24));
  const mesh = plateMesh({ rIn: ROTOR.rIn, rOut: ROTOR.rOut, holes, pattern: 120 }, h);
  yield;
  return yield* freePlate(mesh, { E: DISC_STEEL.E, nu: DISC_STEEL.nu, t: 2 * DISC_HALF });
}

/** The ring's inner edge, where the bobbins hold it. */
const BY_BOBBINS = ROTOR.rIn + 3.5;
/**
 * The bobbins against 1 N·mm of the pads, whose friction is F. They only hold round the disc (their slots leave the
 * ring free to grow): the torque in equal shares, the force as in a round of bolts.
 */
function bobbins(F: Pt): PointForce[] {
  const m = CARRIER.bobbins;
  return Array.from({ length: m }, (_, i) => {
    const a = (2 * Math.PI * i) / m;
    const t: Pt = [-Math.sin(a), Math.cos(a)];
    const f = -(1 / (m * ROTOR.rIn) + ((F[0] * t[0] + F[1] * t[1]) * 2) / m);
    return { at: [ROTOR.rIn * Math.cos(a), ROTOR.rIn * Math.sin(a)], f: [f * t[0], f * t[1]] };
  });
}

/** 1 N·mm of braking torque: the pads (their middle at the angle `pads` in the wheel's frame) and the bobbins. */
function loadRing(model: PlateModel, pads: number): PlateSolution {
  const { mesh } = model;
  const { rIn, rOut, half } = ROTOR.pad;
  const drag: { node: number; r: number; fx: number; fy: number }[] = [];
  for (let n = 0; n < mesh.x.length; n++) {
    const r = Math.hypot(mesh.x[n], mesh.y[n]);
    const off = Math.atan2(mesh.y[n], mesh.x[n]) - pads;
    if (r < rIn || r > rOut || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > half) continue;
    // The wheel turns clockwise: the pads drag anticlockwise.
    drag.push({ node: n, r, fx: -mesh.y[n] / r, fy: mesh.x[n] / r });
  }
  const T = drag.reduce((t, d) => t + d.r, 0);
  const loads = drag.map((d) => ({ node: d.node, fx: d.fx / T, fy: d.fy / T }));
  const F = resultant(loads.map((l) => ({ at: [mesh.x[l.node], mesh.y[l.node]], f: [l.fx, l.fy] }))).f;
  for (const q of bobbins(F)) loads.push(...spread(mesh, (x, y) => Math.hypot(x - q.at[0], y - q.at[1]) < 6 && Math.hypot(x, y) < BY_BOBBINS, q));
  return loadPlate(model, loads, 0);
}

// ------------------------------------------------------------------ a front caliper, cut along the radius

/** Mean width of the caliper's solid ends round the disc (both together): the bridges' reach, and the ends' beside the pads. */
const BRIDGES = 2 * CALIPER.bridge.reach * ((CALIPER.bridge.rIn + CALIPER.bridge.rOut) / 2);
const ENDS = 2 * ((CALIPER.half - ROTOR.pad.half) * BRAKE.r * 1000 + ((CALIPER.rOut - CALIPER.rIn) / 2) * (Math.PI / 4));

function* caliperModel(h: number): Generator<void, PlateModel> {
  const { rIn, rOut, gap, out, bridge } = CALIPER;
  const solids: Pt[][] = [rect(-out, -gap, rIn, rOut), rect(gap, out, rIn, rOut), rect(-bridge.out, bridge.out, bridge.rIn, bridge.rOut), rounding([-gap, bridge.rIn], 1, -1, 4), rounding([gap, bridge.rIn], -1, -1, 4)];
  const mesh = squareMesh(solids, [], h);
  yield;
  thick(mesh, (_z, r) => (r > bridge.rIn ? BRIDGES : ENDS));
  return yield* freePlate(mesh, { E: AL7075.E, nu: AL7075.nu, t: ENDS });
}

/** 1 N of the pistons on each half, away from the disc. */
const PISTON_R = BRAKE.r * 1000;
function loadCaliper(model: PlateModel): PlateSolution {
  const { gap, out } = CALIPER;
  const { rIn, rOut } = ROTOR.pad;
  return loadPlate(model, [-1, 1].flatMap((s) => spread(model.mesh, s < 0 ? inside(-out, -gap, rIn, rOut) : inside(gap, out, rIn, rOut), { at: [s * gap, PISTON_R], f: [s, 0] })), 0);
}

// ------------------------------------------------------------------ the top triple clamp

/** The stem's thread in the clamp (radius, assumed: the nut hides it). */
const STEM = 13;
const TOP_PLATE = topPlate();
/** The clamp's outline with its inner corners rounded over 10 mm of each side, as a cutter leaves them. */
const OUTLINE = roundInner(TOP_PLATE.outline, 10);

/** Rounds the inner corners (sharper than 15°) of a closed outline. */
function roundInner(raw: Pt[], reach: number): Pt[] {
  const pts = raw.filter((p, i) => Math.hypot(p[0] - raw[(i + 1) % raw.length][0], p[1] - raw[(i + 1) % raw.length][1]) > 1e-6);
  const n = pts.length;
  const at = (i: number): Pt => pts[((i % n) + n) % n];
  const turnOf = pts.reduce((t, p, i) => t + p[0] * at(i + 1)[1] - p[1] * at(i + 1)[0], 0) > 0 ? 1 : -1;
  /** From corner i one way along the outline: how many points are passed within `reach`, and the point at its end. */
  const walk = (i: number, way: 1 | -1): { passed: number; end: Pt } => {
    let left = reach;
    for (let k = 0; ; k++) {
      const [a, b] = [at(i + way * k), at(i + way * (k + 1))];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l >= left) return { passed: k, end: [a[0] + ((b[0] - a[0]) * left) / l, a[1] + ((b[1] - a[1]) * left) / l] };
      left -= l;
    }
  };
  const drop = new Set<number>();
  const arcs = new Map<number, Pt[]>();
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [at(i - 1), at(i), at(i + 1)];
    const [u, v] = [unit(a, b), unit(b, c)];
    if ((u[0] * v[1] - u[1] * v[0]) * turnOf > -Math.sin(Math.PI / 12)) continue;
    const [back, on] = [walk(i, -1), walk(i, 1)];
    for (let k = -back.passed; k <= on.passed; k++) if (k) drop.add((((i + k) % n) + n) % n);
    arcs.set(i, Array.from({ length: 9 }, (_, k): Pt => {
      const t = k / 8;
      const [p, q, w] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      return [p * back.end[0] + q * b[0] + w * on.end[0], p * back.end[1] + q * b[1] + w * on.end[1]];
    }));
  }
  return pts.flatMap((p, i) => arcs.get(i) ?? (drop.has(i) ? [] : [p]));
}

function* clampModel(h: number): Generator<void, PlateModel> {
  const { pockets, bores, stem, y } = TOP_PLATE;
  const mesh = squareMesh([OUTLINE], [...bores.map(([x, z, r]) => circle(x, z, r)), circle(...stem, STEM, 64)], h);
  yield;
  const inPocket = (x: number, z: number): boolean => pockets.some((p) => p.reduce((odd, [px, pz], i) => {
    const [qx, qz] = p[(i + 1) % p.length];
    return pz > z !== qz > z && x < px + ((qx - px) * (z - pz)) / (qz - pz) ? !odd : odd;
  }, false));
  thick(mesh, (x, z) => (inPocket(x, z) ? y[1] : y[2]) - y[0]);
  return yield* freePlate(mesh, { E: AL7075.E, nu: AL7075.nu, t: y[2] - y[0] });
}

/** Both legs push the clamp with 1 N forwards; the stem holds it. */
const CLAMP_UNIT: PointForce[] = [...TOP_PLATE.bores.map(([x, z]): PointForce => ({ at: [x, z], f: [1, 0] })), { at: TOP_PLATE.stem, f: [-2, 0] }];
function loadClamp(model: PlateModel): PlateSolution {
  const r = [...TOP_PLATE.bores.map((b) => b[2]), STEM];
  return loadPlate(model, CLAMP_UNIT.flatMap((q, i) => bearing(model.mesh, r[i], q)), 0);
}

// ------------------------------------------------------------------ round tubes: the handlebar, the rear axle

/** Bores, assumed (mm), and where the wheel's bearings sit on the axle, across the bike (the left one by the chain). */
export const BORE = { bar: 7.5, axle: 11 };
export const WHEEL_BEARINGS = [-110, 95];
const barRadius = (z: number): number => {
  const r = BAR_SHAPE.radius;
  const i = Math.max(0, Math.min(r.length - 2, r.findIndex((_, k) => k + 1 < r.length && z <= r[k + 1][0])));
  const t = Math.min(1, Math.max(0, (z - r[i][0]) / (r[i + 1][0] - r[i][0])));
  return r[i][1] + (r[i + 1][1] - r[i][1]) * t;
};
const BAR_END = BAR_SHAPE.radius[BAR_SHAPE.radius.length - 1][0];
export const BAR_STRIP = tubeStrip(-4, BAR_END, barRadius, BORE.bar);
const AXLE_END = Z_REAR + 18;
export const AXLE_STRIP = tubeStrip(-AXLE_END, AXLE_END, () => R_AXLE, BORE.axle);

const HAND = (BAR_SHAPE.grip[0] + BAR_SHAPE.grip[1]) / 2;
/** The hand pushes 1 N forwards in the middle of the grip; the clamp ring holds the bar's root. */
export const BAR_UNIT: PointForce[] = [{ at: [0, HAND], f: [1, 0] }, { at: [0, HAND], f: [-1, 0] }];
/** The same for beam theory: the ring's force and moment as a pair of forces at the two edges of the ring. */
export const BAR_BEAM: PointForce[] = [{ at: [0, -4], f: [(HAND - 4) / 8, 0] }, { at: [0, 4], f: [-(HAND + 4) / 8, 0] }, BAR_UNIT[0]];
function loadBar(model: PlateModel): PlateSolution {
  const [hand, root] = BAR_UNIT;
  return loadPlate(model, [...spread(model.mesh, band(HAND, 40), hand), ...spread(model.mesh, (_x, z) => z <= 4, root)], 0);
}

/** Mass of the rider, assumed (kg): under braking all of it leans on the two arms (the knees on the tank take a part in truth). */
const RIDER = 75;

/** The forces on the rear axle in the plane of the largest: the direction of that plane (x, y of the bike) and the forces there. */
export function axleForces(c: StressCase): { dir: Pt; list: PointForce[] } {
  const { Nr, F, chain } = c.forces.accel;
  const run = unit([PATH.upR[0], PATH.upR[1]], [PATH.upF[0], PATH.upF[1]]);
  // The road at the wheel's middle, the chain at its line: shared by the two bearings of the wheel, as on a beam.
  const [a, b] = WHEEL_BEARINGS;
  const road: Pt = [F, Nr * c.bump];
  const pull: Pt = [chain * run[0], chain * run[1]];
  const share = (z: number): number => (b - z) / (b - a);
  const left: Pt = [road[0] * share(0) + pull[0] * share(CHAIN_Z), road[1] * share(0) + pull[1] * share(CHAIN_Z)];
  const all: Pt = [road[0] + pull[0], road[1] + pull[1]];
  const dir = unit([0, 0], left);
  const on = (f: Pt): number => f[0] * dir[0] + f[1] * dir[1];
  const l = on(left);
  const r = on(all) - l;
  const right = (l * (a + Z_REAR) + r * (b + Z_REAR)) / (2 * Z_REAR);
  return {
    dir,
    list: [
      { at: [0, a], f: [l, 0] },
      { at: [0, b], f: [r, 0] },
      { at: [0, -Z_REAR], f: [right - l - r, 0] },
      { at: [0, Z_REAR], f: [-right, 0] },
    ],
  };
}
const loadAxle = (model: PlateModel, list: PointForce[]): PlateSolution => loadPlate(model, list.flatMap((q, i) => spread(model.mesh, band(q.at[1], i < 2 ? 8 : 16), q)), 0);

// ------------------------------------------------------------------ the models, worked out once

const H = { crank: [2.4, 1.7, 1.2, 0.85], ring: [3.2, 2.6, 2.1, 1.7], caliper: [1.5, 1, 0.75, 0.5], clamp: [3, 2.2, 1.7, 1.25] };
const SHOWN = 2;
const crankSteps = crankModel(H.crank[SHOWN]);
const ringSteps = ringModel(H.ring[SHOWN]);
const caliperSteps = caliperModel(H.caliper[SHOWN]);
const clampSteps = clampModel(H.clamp[SHOWN]);
const barSteps = stripModel(BAR_STRIP, AL6082);
const axleSteps = stripModel(AXLE_STRIP, CRMO);
export const MORE_STEPS = [crankSteps, ringSteps, caliperSteps, clampSteps, barSteps, axleSteps];

const once = (of: () => PlateSolution): (() => PlateSolution) => {
  let s: PlateSolution | null = null;
  return () => (s ??= of());
};
export const crankSolution = once(() => seenFrom(loadCrank(modelOf(crankSteps)), (z, q) => Math.abs(q) < CRANK_SHAPE.main && (z < LEFT[1] || z > MIDDLE[0])));
export const caliperSolution = once(() => seenFrom(loadCaliper(modelOf(caliperSteps)), (_z, r) => r > CALIPER.bridge.rIn));
export const clampSolution = once(() => seenFrom(loadClamp(modelOf(clampSteps)), (x, z) => Math.hypot(x - TOP_PLATE.stem[0], z - TOP_PLATE.stem[1]) < STEM + 6));
export const barSolution = once(() => seenFrom(loadBar(modelOf(barSteps)), (_x, z) => z <= 4));
export const ringSolution = (pads: number): PlateSolution => seenFrom(loadRing(modelOf(ringSteps), pads), (x, y) => Math.hypot(x, y) < BY_BOBBINS);
export const axleSolution = (c: StressCase): PlateSolution => seenFrom(loadAxle(modelOf(axleSteps), axleForces(c).list), (_x, z) => Math.abs(z) > Z_REAR - 16);

/** Peaks per unit load on four meshes each (a test works them out again, `solveMoreStudy`); the ring with the wheel as built. */
export const MORE_CONVERGENCE: Record<'crank' | 'ring' | 'caliper' | 'clamp', Convergence> = {
  crank: { title: L('Колянов вал', 'Crankshaft'), elements: [2451, 4670, 9690, 19084], peak: [0.0182737287, 0.0175441046, 0.020518671, 0.0201391621], shown: SHOWN },
  ring: { title: L('Спирачен диск', 'Brake disc'), elements: [7440, 13152, 22368, 33552], peak: [0.0000934553013, 0.0000934603025, 0.0000962321894, 0.0000962190778], shown: SHOWN },
  caliper: { title: L('Спирачен апарат', 'Brake caliper'), elements: [2196, 4858, 8674, 19416], peak: [0.0359456397, 0.0383598893, 0.0394672121, 0.0408320147], shown: SHOWN },
  clamp: { title: L('Горна скоба', 'Top clamp'), elements: [3204, 5942, 9886, 18296], peak: [0.0129774191, 0.0128193835, 0.0141258534, 0.01441368], shown: SHOWN },
};
export function solveMoreStudy(): Record<keyof typeof MORE_CONVERGENCE, { elements: number[]; peak: number[] }> {
  const of = (r: PlateSolution[]): { elements: number[]; peak: number[] } => ({ elements: r.map((s) => s.mesh.tri.length / 3), peak: r.map((s) => s.peak) });
  return {
    crank: of(H.crank.map((h) => loadCrank(modelOf(crankModel(h))))),
    ring: of(H.ring.map((h) => loadRing(modelOf(ringModel(h)), ANGLE))),
    caliper: of(H.caliper.map((h) => loadCaliper(modelOf(caliperModel(h))))),
    clamp: of(H.clamp.map((h) => loadClamp(modelOf(clampModel(h))))),
  };
}

// ------------------------------------------------------------------ what the panel shows

export function crank(c: StressCase): StressResult {
  const sol = crankSolution();
  const { pull, push } = rodForces(c.rpm);
  const F = Math.max(pull, push);
  const at = locator(sol.mesh);
  const turn = c.angles.crank ?? 0;
  const throws = [PINS.A, PINS.B].map((p) => ({ a: p.phi + turn, side: Math.sign(p.z) / Math.sign(THROW) }));
  return {
    fields: [
      {
        partId: 'crankshaft',
        allowable: allowable(CRANK_STEEL),
        stress: (p) => Math.max(...throws.map(({ a, side }) => at((side * p[2]) / S, (p[0] * Math.cos(a) + p[1] * Math.sin(a)) / S, sol.fem.nodalVm) ?? 0)) * F,
      },
    ],
    checks: [check(CRANK_STEEL, L('Колянов вал', 'Crankshaft'), sol.peak * F, L('Най-голямото напрежение е в закръглението между шийката и рамото: там силата сменя посоката си.', 'The highest stress is in the rounding between journal and web, where the force turns the corner.'))],
    plots: [
      contourPlot(STRESS, () => ({ sol, scale: F, arrows: times(CRANK_UNIT, F), title: L('Едно коляно в разрез: σ по фон Мизес', 'One throw, cut open: von Mises σ') })),
      deformedPlot(DEFORMED, () => ({ sol, scale: F, title: L('Коляно: деформирана форма', 'Throw: deformed shape') })),
      study(MORE_CONVERGENCE.crank, F),
    ],
    values: [
      { label: L('Обороти на двигателя', 'Engine speed'), value: `${Math.round(c.rpm)} min⁻¹` },
      { label: L('Сила от мотовилката', 'Force of the con rod'), value: kN(F) },
      { label: L('Радиус на закръгленията (прието)', 'Radius of the fillets (assumed)'), value: `${FILLET} mm` },
      size(ELEMENTS, sol),
      material(CRANK_STEEL),
    ],
    warnings: [
      BALANCE,
      info(
        'Моделът е равнината през оста на вала и шийката; дебелината на всеки елемент е материалът напреки на нея. Включена е само силата на едната мотовилка в мъртвата точка, без усукването и без центробежните сили на рамената.',
        'The model is the plane through the shaft’s axis and the crank pin; the thickness of each element is the material across it. Only the force of one con rod at the dead centre is included, without the twist and the centrifugal forces of the webs.',
      ),
    ],
  };
}

export function brakeRing(c: StressCase): StressResult {
  const torque = (c.forces.brake.Bf * F_TYRE) / 2;
  const rot = c.angles.wheelF ?? 0;
  const sol = ringSolution(ANGLE - rot);
  const at = locator(sol.mesh);
  // The pads' friction as one arrow, and the bobbins'.
  const { x, y } = sol.mesh;
  const drag = sol.loads.filter((l) => Math.hypot(x[l.node], y[l.node]) > BY_BOBBINS).reduce((t, l): Pt => [t[0] + l.fx, t[1] + l.fy], [0, 0] as Pt);
  const pads: PointForce = { at: [PISTON_R * Math.cos(ANGLE - rot), PISTON_R * Math.sin(ANGLE - rot)], f: drag };
  const arrows = times([pads, ...bobbins(drag)], torque);
  return {
    fields: [
      {
        partId: 'wheelF',
        allowable: allowable(DISC_STEEL),
        stress: (p: Vec3) => {
          const r = Math.hypot(p[0], p[1]) / S;
          if (Math.abs(Math.abs(p[2] / S) - DISC_Z) > DISC_HALF + 0.6 || r < ROTOR.rIn - 0.5 || r > ROTOR.rOut + 1) return 0;
          return (at(...turned(p[0] / S, p[1] / S, -rot), sol.fem.nodalVm) ?? 0) * torque;
        },
      },
    ],
    checks: [check(DISC_STEEL, L('Спирачен диск', 'Brake disc'), sol.peak * torque, L('Най-голямото напрежение е до най-натоварената втулка или до отвор под накладките. От самите сили дискът е слабо натоварен – истинското изпитание за него е топлината.', 'The highest stress is by the most loaded bobbin or by a hole under the pads. The forces alone load the disc little – its real trial is the heat.'))],
    plots: [
      contourPlot(STRESS, () => ({ sol, scale: torque, rot, arrows, title: L('Диск, накладките дърпат: σ по фон Мизес', 'Disc, the pads dragging: von Mises σ') })),
      contourPlot(L('Под накладките', 'Under the pads'), () => ({ sol, scale: torque, rot, arrows, zoom: { c: [140 * Math.cos(ANGLE - rot), 140 * Math.sin(ANGLE - rot)], half: 36 }, title: L('Под накладките: σ по фон Мизес', 'Under the pads: von Mises σ') })),
      deformedPlot(DEFORMED, () => ({ sol, scale: torque, rot, title: L('Диск: деформирана форма', 'Disc: deformed shape') })),
      study(MORE_CONVERGENCE.ring, torque),
    ],
    values: [
      { label: L('Спирачен момент на един диск', 'Braking torque per disc'), value: `${Math.round(torque / 1000)} N·m` },
      { label: L('Триене на двете накладки', 'Friction of the two pads'), value: kN(torque / PISTON_R) },
      size(ELEMENTS, sol),
      material(DISC_STEEL),
    ],
    warnings: [BALANCE, info('Включено е само триенето на накладките. Напреженията от нагряването, които при дълго спиране са по-големи, не са сметнати.', 'Only the friction of the pads is included. The stresses of the heating, larger in a long stop, are not worked out.')],
  };
}

export function caliper(c: StressCase): StressResult {
  const sol = caliperSolution();
  const pad = (c.forces.brake.Bf * F_TYRE) / 2 / (2 * BRAKE.mu * PISTON_R);
  const at = locator(sol.mesh);
  const { gap } = CALIPER;
  return {
    fields: [
      {
        partId: 'brakeF',
        allowable: allowable(AL7075),
        stress: (p) => {
          const [x, y] = [p[0] / S - FW.x, p[1] / S - FW.y];
          const off = Math.atan2(y, x) - ANGLE;
          if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > CALIPER.half + 0.2) return 0;
          return (at(Math.abs(p[2] / S) - DISC_Z, Math.hypot(x, y), sol.fem.nodalVm) ?? 0) * pad;
        },
      },
    ],
    checks: [check(AL7075, L('Спирачен апарат', 'Brake caliper'), sol.peak * pad, L('Буталата разтварят апарата като щипка; най-много се опъва вътрешният ъгъл на моста над диска.', 'The pistons spread the caliper like a clip; the inner corner of the bridge over the disc is stretched most.'))],
    plots: [
      contourPlot(STRESS, () => ({ sol, scale: pad, arrows: [-1, 1].map((s) => ({ at: [s * gap, PISTON_R], f: [s * pad, 0] })), title: L('Апарат в разрез: σ по фон Мизес', 'Caliper, cut open: von Mises σ') })),
      deformedPlot(DEFORMED, () => ({ sol, scale: pad, title: L('Апарат: как се разтваря', 'Caliper: how it spreads') })),
      study(MORE_CONVERGENCE.caliper, pad),
    ],
    values: [
      { label: L('Спирачна сила на предната гума', 'Braking force at the front tyre'), value: kN(c.forces.brake.Bf) },
      { label: L('Сила на буталата върху накладка', 'Force of the pistons on a pad'), value: kN(pad) },
      size(ELEMENTS, sol),
      material(AL7075),
    ],
    warnings: [BALANCE, info('Моделът е разрез по радиуса на диска, с двата моста и плътните краища на апарата събрани в едно сечение. Страничното дърпане на накладките не е включено.', 'The model is a cut along the radius of the disc, with both bridges and the solid ends of the caliper taken together in one section. The sideways drag of the pads is left out.')],
  };
}

export function topClampPart(c: StressCase): StressResult {
  const sol = clampSolution();
  // What the outer tube does to the clamp, the opposite of what the clamp does to it.
  const F = -legForces(c).outer[3].f[0];
  const k = Math.abs(F);
  const at = locator(sol.mesh);
  const [y0, , y1] = TOP_PLATE.y;
  const rot = Math.PI / 2;
  return {
    fields: [
      {
        partId: 'fork',
        allowable: allowable(AL7075),
        stress: (p) => {
          const [x, y, z] = INVERSE(p);
          // (Not the tubes that pass through its bores.)
          const inBore = TOP_PLATE.bores.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r - 0.1);
          return inBore || y < y0 - 0.5 || y > y1 + 0.5 ? 0 : (at(x, z, sol.fem.nodalVm) ?? 0) * k;
        },
      },
    ],
    checks: [check(AL7075, L('Горна скоба на вилката', 'Top clamp of the fork'), sol.peak * k, L('Напрежението е малко: скобата се прави дебела заради коравината, за да не се усуква предницата.', 'The stress is low: the clamp is made thick for its stiffness, so that the front does not twist.'))],
    plots: [
      contourPlot(STRESS, () => ({ sol, scale: k, rot, arrows: times(CLAMP_UNIT, F), title: L('Горна скоба отгоре: σ по фон Мизес', 'Top clamp from above: von Mises σ') })),
      deformedPlot(DEFORMED, () => ({ sol, scale: k, rot, title: L('Горна скоба: деформирана форма', 'Top clamp: deformed shape') })),
      study(MORE_CONVERGENCE.clamp, k),
    ],
    values: [
      { label: L('Сила от всеки крак', 'Force of each leg'), value: kN(k) },
      { label: L('Сила в оста на кормилото', 'Force in the steering stem'), value: kN(2 * k) },
      { label: L('Дебелина: в джобовете / извън тях', 'Thickness: in the pockets / outside'), value: `${TOP_PLATE.y[1] - y0} / ${y1 - y0} mm` },
      size(ELEMENTS, sol),
      material(AL7075),
    ],
    warnings: [BALANCE, info('Прорезите при стягащите болтове се приемат за затворени, а отворът за оста на кормилото е Ø 26 mm (прието).', 'The slits at the pinch bolts are taken as closed, and the bore for the steering stem is Ø 26 mm (assumed).')],
  };
}

const TO_BAR = barFrame().invert().elements;

export function handlebar(c: StressCase): StressResult {
  const sol = barSolution();
  const F = (RIDER * G * c.brakeG) / 2;
  const at = locator(sol.mesh);
  const list = times(BAR_UNIT, F);
  // The ring's force acts on the bar's root: drawn there.
  const arrows: PointForce[] = [list[0], { at: [0, 0], f: list[1].f }];
  const rot = -Math.PI / 2;
  return {
    fields: [
      {
        partId: 'bars',
        allowable: allowable(AL6082),
        stress: (p) => {
          // (The part turns with the rear wheel's body, whose frame it is in.)
          const [x, y, z] = [p[0] / S + RW.x, p[1] / S + RW.y, Math.abs(p[2] / S)];
          const e = TO_BAR;
          const bx = e[0] * x + e[4] * y + e[8] * z + e[12];
          const by = e[1] * x + e[5] * y + e[9] * z + e[13];
          const bz = e[2] * x + e[6] * y + e[10] * z + e[14];
          if (bz < -4 || bz > BAR_END || Math.hypot(bx, by) > 20) return 0;
          // The grip and the switches wear the colour of the bar under them.
          const R = barRadius(bz);
          return (at((bx * Math.min(1, (R - 0.05) / Math.max(R, Math.hypot(bx, by)))), bz, sol.fem.nodalVm) ?? 0) * F;
        },
      },
    ],
    checks: [check(AL6082, L('Кормило', 'Handlebar'), sol.peak * F, L('Кормилото е конзола: ръката бута в края, а най-много се огъва до скобата.', 'The bar is a cantilever: the hand pushes at its end and it bends most by the clamp.'))],
    plots: [
      contourPlot(STRESS, () => ({ sol, scale: F, rot, arrows, title: L('Кормило: σ по фон Мизес', 'Handlebar: von Mises σ') })),
      deformedPlot(DEFORMED, () => ({ sol, scale: F, rot, title: L('Кормило: деформирана форма', 'Handlebar: deformed shape') })),
      againstBeam(BAR_STRIP, () => sol, () => BAR_BEAM, F, L('Напрежение по задния ръб на кормилото', 'Stress along the rear edge of the bar'), L('mm от скобата навън', 'mm outwards from the clamp')),
    ],
    values: [
      { label: L('Маса на водача (прието)', 'Mass of the rider (assumed)'), value: `${RIDER} kg` },
      { label: L('Натиск на едната ръка', 'Push of one hand'), value: kN(F) },
      { label: L('Тръба: Ø външен / отвор (прието)', 'Tube: outer Ø / bore (assumed)'), value: `${nb(2 * barRadius(100))} / ${nb(2 * BORE.bar)} mm` },
      size(ELEMENTS, sol),
      material(AL6082),
    ],
    warnings: [BALANCE, info('При спиране цялата маса на водача се подпира на двете ръце – по-тежко, отколкото е в действителност, защото и коленете държат. Ръкохватките са оцветени като тръбата под тях.', 'Under braking the whole mass of the rider leans on the two hands – harder than in truth, as the knees hold too. The grips wear the colour of the bar under them.')],
  };
}

function againstBeam(strip: typeof BAR_STRIP, sol: () => PlateSolution, forces: () => PointForce[], k: number, title: LText, along: LText): ReturnType<typeof beamPlot> {
  return beamPlot(AGAINST, title, along, () => {
    const s = sol();
    const r = alongStrip(strip, s.mesh, s.fem, forces(), 1);
    return [
      { label: THEORY, colour: BEAM_C, points: r.at.map((p, i) => [p[1], r.beam[i] * k]) },
      { label: FEM, colour: FEM_C, dots: true, points: r.at.map((p, i): [number, number] => [p[1], r.fem[i] * k]).filter((_, i) => i % 3 === 0) },
    ];
  });
}

export function rearAxle(c: StressCase): StressResult {
  const { dir, list } = axleForces(c);
  const sol = axleSolution(c);
  const at = locator(sol.mesh);
  const rot = -Math.PI / 2;
  return {
    fields: [
      {
        partId: 'swingarm',
        allowable: allowable(CRMO),
        stress: (p) => {
          const [x, y] = [p[0] / S - RW.x, p[1] / S - RW.y];
          return Math.hypot(x, y) > R_AXLE + 0.4 ? 0 : (at(x * dir[0] + y * dir[1], p[2] / S, sol.fem.nodalVm) ?? 0);
        },
      },
    ],
    checks: [check(CRMO, L('Задна ос', 'Rear axle'), sol.peak, L('Веригата дърпа отляво, затова оста се огъва най-много при левия лагер на колелото.', 'The chain pulls on the left, so the axle bends most by the left bearing of the wheel.'))],
    plots: [
      contourPlot(STRESS, () => ({ sol, scale: 1, rot, arrows: list, title: L('Задна ос: σ по фон Мизес', 'Rear axle: von Mises σ') })),
      deformedPlot(DEFORMED, () => ({ sol, scale: 1, rot, title: L('Задна ос: деформирана форма', 'Rear axle: deformed shape') })),
      againstBeam(AXLE_STRIP, () => sol, () => list, 1, L('Напрежение по ръба на оста', 'Stress along the edge of the axle'), L('mm напреки на мотора (вляво – веригата)', 'mm across the bike (the chain on the left)')),
    ],
    values: [
      { label: L('Опън на веригата', 'Chain pull'), value: kN(c.forces.accel.chain) },
      { label: L('Товар на задното колело', 'Load on the rear wheel'), value: kN(c.forces.accel.Nr * c.bump) },
      { label: L('Сила на левия лагер', 'Force of the left bearing'), value: kN(Math.abs(list[0].f[0])) },
      { label: L('Ос: Ø външен / отвор (прието)', 'Axle: outer Ø / bore (assumed)'), value: `${2 * R_AXLE} / ${2 * BORE.axle} mm` },
      size(ELEMENTS, sol),
      material(CRMO),
    ],
    warnings: [BALANCE, info('Оста е показана в равнината на най-голямата сила. Местата на двата лагера на колелото са приети: 110 mm вляво и 95 mm вдясно от средата.', 'The axle is shown in the plane of the largest force. The places of the two wheel bearings are assumed: 110 mm to the left and 95 mm to the right of the middle.')],
  };
}
