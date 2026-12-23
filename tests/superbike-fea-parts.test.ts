import { describe, expect, it } from 'vitest';
import { superbike } from '../src/mechanisms/superbike';
import { BORE_R, CRANK_R, ROD, ROD_SHAPE, rodPlace } from '../src/mechanisms/superbike/engine';
import { resultant, tubeDepth, type PointForce } from '../src/mechanisms/superbike/feaBodies';
import type { PlateMesh, PlateSolution } from '../src/mechanisms/superbike/fea';
import { LEG_X, LEG_Z, OUTER_BOTTOM, R_INNER, R_OUTER } from '../src/mechanisms/superbike/fork';
import { bikeForces } from '../src/mechanisms/superbike/forces';
import { PLATE, ROCKER, ROCKER_GAP } from '../src/mechanisms/superbike/linkage';
import { FW, RAKE_DEG, S } from '../src/mechanisms/superbike/params';
import { SHOCK_BOTTOM } from '../src/mechanisms/superbike/shock';
import {
  ARM_STRIP,
  BUSH,
  INNER_STRIP,
  OUTER_STRIP,
  PART_CONVERGENCE,
  ROCKER_UNIT,
  WALL,
  alongStrip,
  armForces,
  armSolution,
  legForces,
  legSolution,
  rockerSolution,
  rodForces,
  rodSolution,
  solvePartStudy,
  type StressCase,
} from '../src/mechanisms/superbike/stressParts';
import type { Vec3 } from '../src/core/types';

const at = (o: Partial<StressCase> = {}, k = 0, brake = 1.1): StressCase => ({ forces: bikeForces(9500, k, brake, 80, 60), rpm: 9500, angles: {}, brakeG: brake, bump: 1.4, ...o });
const size = ({ f }: PointForce): number => Math.hypot(...f);
const loadsOf = (s: PlateSolution): PointForce[] => s.loads.map((l) => ({ at: [s.mesh.x[l.node], s.mesh.y[l.node]], f: [l.fx, l.fy] }));
const sound = (m: PlateMesh): boolean => {
  for (let e = 0; e < m.tri.length; e += 3) {
    const [p, q, r] = [m.tri[e], m.tri[e + 1], m.tri[e + 2]];
    if ((m.x[q] - m.x[p]) * (m.y[r] - m.y[p]) - (m.x[r] - m.x[p]) * (m.y[q] - m.y[p]) <= 0) return false;
  }
  return true;
};
const solutions = (): Record<string, PlateSolution> => ({ ...rodSolution(), rocker: rockerSolution(), arm: armSolution(at()), ...legSolution(at()) });

describe('track bike FEA, free bodies – loads', () => {
  it('the forces on each part are in balance, on paper and on the nodes', () => {
    const arm = armForces(at());
    const leg = legForces(at());
    const paper: Record<string, PointForce[]> = { rocker: Object.values(ROCKER_UNIT), arm: [arm.axle, arm.rocker, arm.pivot], inner: leg.inner, outer: leg.outer };
    const nodes = Object.fromEntries(Object.entries(solutions()).map(([k, s]) => [k, loadsOf(s)]));
    for (const [name, list] of [...Object.entries(paper), ...Object.entries(nodes)]) {
      const sum = resultant(list);
      const f = Math.max(...list.map(size));
      expect(Math.hypot(...sum.f) / f, name).toBeLessThan(1e-9);
      // (Moments: against the largest force on an arm of a metre.)
      expect(Math.abs(sum.m) / (f * 1000), name).toBeLessThan(1e-9);
    }
  });

  it('the forces come through whole: each eye of the rod takes the unit force', () => {
    for (const s of Object.values(rodSolution())) {
      const small = resultant(loadsOf(s).filter((q) => q.at[1] > ROD / 2));
      expect(Math.abs(small.f[1])).toBeCloseTo(1, 9);
      expect(small.f[0]).toBeCloseTo(0, 9);
    }
  });

  it('the rod: inertia of the piston at the top dead centre, gas pressure in proportion to the torque', () => {
    const w = (14000 * Math.PI) / 30;
    const { pull, push, gas } = rodForces(14000);
    // m·r·ω²·(1 + λ) for 0.28 kg.
    expect(pull / (0.28 * (CRANK_R / 1000) * w * w * (1 + CRANK_R / ROD))).toBeCloseTo(1, 2);
    expect(push).toBeCloseTo(gas - pull, 6);
    expect(rodForces(9500).gas).toBeCloseTo(10 * Math.PI * BORE_R ** 2, 6);
    expect(rodForces(0)).toEqual({ pull: 0, push: 0, gas: 0 });
  });

  it('a bigger bump presses the shock harder; more braking loads the fork more', () => {
    expect(armForces(at({ bump: 2 })).shock).toBeGreaterThan(armForces(at({ bump: 1 })).shock);
    expect(size(legForces(at({}, 0, 1)).inner[1])).toBeGreaterThan(size(legForces(at({}, 0, 0.5)).inner[1]));
  });
});

describe('track bike FEA, free bodies – against hand calculations', () => {
  it('sound meshes, solved', () => {
    for (const [name, s] of Object.entries(solutions())) {
      expect(sound(s.mesh), name).toBe(true);
      expect(s.fem.converged, name).toBe(true);
    }
  });

  it('the middle of the rod carries F / A', () => {
    const { pull } = rodSolution();
    const y0 = 60;
    const { w0, w1, y0: a, y1: b, depth } = ROD_SHAPE.shank;
    const half = w0 + ((w1 - w0) * (y0 - a)) / (b - a);
    const { x, y, tri } = pull.mesh;
    let [sum, n] = [0, 0];
    for (let e = 0; e < tri.length / 3; e++) {
      const [i, j, k] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
      if (Math.abs((y[i] + y[j] + y[k]) / 3 - y0) > 3 || Math.abs((x[i] + x[j] + x[k]) / 3) > half) continue;
      sum += pull.fem.sy[e];
      n++;
    }
    expect((sum / n) * (2 * half * depth)).toBeCloseTo(1, 1);
  });

  it('the tube strip has the area and the second moment of area of the tube', () => {
    const [R, r] = [R_OUTER, R_OUTER - WALL.outer];
    let [A, I] = [0, 0];
    const v = OUTER_STRIP.lines.map((q) => (2 * q - 1) * R);
    for (let j = 0; j + 1 < v.length; j++) {
      const d = tubeDepth(R, r, v[j], v[j + 1]) * (v[j + 1] - v[j]);
      A += d;
      I += d * (((v[j] + v[j + 1]) / 2) ** 2 + (v[j + 1] - v[j]) ** 2 / 12);
    }
    expect(A / (Math.PI * (R * R - r * r))).toBeCloseTo(1, 6);
    expect(I / ((Math.PI / 4) * (R ** 4 - r ** 4))).toBeCloseTo(1, 2);
  });

  it('swingarm and fork tubes bend as beam theory says, away from where the forces go in', () => {
    const arm = armForces(at());
    const legF = legForces(at());
    const leg = legSolution(at());
    // `reach`: a little over the height of the section, the distance at which the way a force goes in no longer shows.
    const cases = [
      { name: 'arm', strip: ARM_STRIP, s: armSolution(at()), list: [arm.axle, arm.rocker, arm.pivot], reach: 95 },
      { name: 'inner', strip: INNER_STRIP, s: leg.inner, list: legF.inner, reach: 55 },
      { name: 'outer', strip: OUTER_STRIP, s: leg.outer, list: legF.outer, reach: 60 },
    ];
    for (const { name, strip, s, list, reach } of cases) {
      const nj = strip.lines.length - 1;
      for (const layer of [1, nj - 1]) {
        const r = alongStrip(strip, s.mesh, s.fem, list, layer);
        const top = Math.max(...r.beam.map(Math.abs));
        let n = 0;
        r.at.forEach((p, i) => {
          if (list.some((q) => Math.hypot(p[0] - q.at[0], p[1] - q.at[1]) < reach)) return;
          if (name !== 'arm' && (p[1] < 70 || Math.abs(p[1] - OUTER_BOTTOM) < 60)) return;
          n++;
          expect(Math.abs(r.fem[i] - r.beam[i]) / top, `${name} at ${p.map(Math.round)}`).toBeLessThan(0.06);
        });
        expect(n, name).toBeGreaterThan(10);
      }
    }
  });

  it('the tubes peak where they bend most: the inner one at the lower bush, the outer one at the lower clamp', () => {
    const { inner, outer } = legSolution(at());
    expect(Math.abs(inner.peakAt[1] - BUSH.low)).toBeLessThan(20);
    expect(outer.peakAt[1]).toBeGreaterThan(330);
    expect(outer.peakAt[1]).toBeLessThan(410);
  });

  it('rod and rocker peak at a bore; the convergence plots show what the meshes give', () => {
    const [x, y] = rodSolution().pull.peakAt;
    expect(Math.hypot(x, y - ROD)).toBeLessThan(ROD_SHAPE.small.R);
    const p = rockerSolution().peakAt;
    expect([ROCKER.pivot, ROCKER.shock, ROCKER.rod].some(([cx, cy, , r]) => Math.hypot(p[0] - cx, p[1] - cy) < r + 2.5)).toBe(true);
    const now = solvePartStudy();
    for (const part of ['rod', 'rocker'] as const) {
      expect(PART_CONVERGENCE[part].elements).toEqual(now[part].elements);
      PART_CONVERGENCE[part].peak.forEach((v, i) => expect(v / now[part].peak[i]).toBeCloseTo(1, 6));
      const [, , shown, finest] = now[part].peak;
      expect(Math.abs(shown / finest - 1)).toBeLessThan(0.05);
    }
  });
});

describe('track bike FEA – the choice of parts', () => {
  const stress = superbike.stress!;
  const parts = stress.params.find((p) => p.id === 'part')!;
  const ids = ['wheelF', 'sprocketR', 'pistons', 'shock', 'swingarm', 'fork', 'crankshaft', 'wheelF', 'brakeF', 'fork', 'bars', 'swingarm'];

  it('each choice shows its own part, with sound numbers, and safe at the start values but for the two the panel warns of', () => {
    expect(parts.options).toHaveLength(ids.length);
    const start = Object.fromEntries(stress.params.map((p) => [p.id, p.default]));
    for (const [i, id] of ids.entries()) {
      for (const rpm of [0, 9500, 14000]) {
        const r = stress.evaluate({ ...start, part: i + 1 }, rpm, { crank: 0.7 });
        expect(r.fields.map((f) => f.partId)).toEqual([id]);
        expect(superbike.parts.some((p) => p.id === id)).toBe(true);
        expect(r.plots.length).toBeGreaterThanOrEqual(3);
        for (const v of r.values) expect(v.value).not.toMatch(/NaN|Infinity|undefined/);
        // (At the peak torque the sprocket in first gear comes to 1.41 and the crankshaft to 1.2, above yield both.)
        const thin = id === 'sprocketR' || id === 'crankshaft';
        expect(r.warnings.some((w) => w.level === 'warn' || w.level === 'error')).toBe(r.checks.some((c) => c.safety < c.required));
        if (thin) expect(r.checks[0].safety).toBeGreaterThan(1.1);
        else for (const c of r.checks) expect(c.safety, `${c.label.en} at ${rpm}`).toBeGreaterThan(c.required);
      }
    }
  });

  it('the 3D colours lie on the part: stressed where it works, nothing beside it', () => {
    const field = (part: number, angles = {}): ((p: Vec3) => number) => stress.evaluate({ part, k: 1, brake: 1.1, bump: 1.4 }, 9500, angles).fields[0].stress;
    const s = (x: number, y: number, z: number): Vec3 => [x * S, y * S, z * S];
    // The rods, wherever the crank stands.
    for (const crank of [0, 1, 4]) {
      const rod = field(3, { crank });
      for (let i = 0; i < 4; i++) {
        const { pin, top, z } = rodPlace(i, crank);
        expect(Math.hypot(top[0] - pin[0], top[1] - pin[1])).toBeCloseTo(ROD, 6);
        expect(rod(s((pin[0] + top[0]) / 2, (pin[1] + top[1]) / 2, z))).toBeGreaterThan(20);
        expect(rod(s((pin[0] + top[0]) / 2, (pin[1] + top[1]) / 2, z + 12))).toBe(0);
      }
    }
    const rocker = field(4);
    const [cx, cy] = [(ROCKER.pivot[0] + ROCKER.shock[0]) / 2, (ROCKER.pivot[1] + ROCKER.shock[1]) / 2];
    expect(rocker(s(cx, cy, SHOCK_BOTTOM.z + ROCKER_GAP + PLATE))).toBeGreaterThan(1);
    expect(rocker(s(cx, cy, SHOCK_BOTTOM.z))).toBe(0);
    const arm = field(5);
    const { from, to } = ARM_STRIP.sections[100];
    const x = to[0] * 0.98 + from[0] * 0.02;
    const y = to[1] * 0.98 + from[1] * 0.02;
    expect(arm(s(x, y, 130))).toBeGreaterThan(1);
    expect(arm(s(x, y, 0))).toBe(0);
    const fork = field(6);
    const a = (RAKE_DEG * Math.PI) / 180;
    const leg = (lx: number, ly: number, z: number): Vec3 => s(FW.x + lx * Math.cos(a) - ly * Math.sin(a), FW.y + lx * Math.sin(a) + ly * Math.cos(a), z);
    expect(fork(leg(LEG_X + R_OUTER, 370, LEG_Z))).toBeGreaterThan(30);
    expect(fork(leg(LEG_X + R_INNER, 150, -LEG_Z))).toBeGreaterThan(30);
    expect(fork(leg(LEG_X + R_OUTER + 20, 370, LEG_Z))).toBe(0);
  });

  it('a hard bump is too much for the rocker: the panel says so', () => {
    const r = stress.evaluate({ part: 4, k: 1, brake: 1.1, bump: 3 }, 9500, {});
    expect(r.checks[0].safety).toBeLessThan(1);
    expect(r.warnings.some((w) => w.level === 'error')).toBe(true);
  });
});
