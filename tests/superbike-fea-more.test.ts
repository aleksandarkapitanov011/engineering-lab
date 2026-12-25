import { describe, expect, it } from 'vitest';
import { superbike } from '../src/mechanisms/superbike';
import { ANGLE, CALIPER, ROTOR } from '../src/mechanisms/superbike/brakes';
import { barFrame } from '../src/mechanisms/superbike/clipOn';
import { CRANK_R, CRANK_SHAPE, PINS } from '../src/mechanisms/superbike/engine';
import type { PlateSolution } from '../src/mechanisms/superbike/fea';
import { resultant, type PointForce } from '../src/mechanisms/superbike/feaBodies';
import { legPoint } from '../src/mechanisms/superbike/fork';
import { bikeForces } from '../src/mechanisms/superbike/forces';
import { DISC_Z } from '../src/mechanisms/superbike/glb';
import { FW, RW, S } from '../src/mechanisms/superbike/params';
import {
  AXLE_STRIP,
  BAR_BEAM,
  BAR_STRIP,
  BORE,
  CRANK_UNIT,
  MORE_CONVERGENCE,
  axleForces,
  axleSolution,
  barSolution,
  caliperSolution,
  clampSolution,
  crankSolution,
  ringSolution,
  solveMoreStudy,
} from '../src/mechanisms/superbike/stressMore';
import { alongStrip, type StressCase } from '../src/mechanisms/superbike/stressParts';
import { R_AXLE } from '../src/mechanisms/superbike/swingarm';
import type { Vec3 } from '../src/core/types';

const at: StressCase = { forces: bikeForces(9500, 0, 1.1, 80, 60), rpm: 9500, angles: {}, brakeG: 1.1, bump: 1.4 };
const solutions: Record<string, () => PlateSolution> = { crank: crankSolution, ring: () => ringSolution(ANGLE), caliper: caliperSolution, clamp: clampSolution, bar: barSolution, axle: () => axleSolution(at) };
const loadsOf = (s: PlateSolution): PointForce[] => s.loads.map((l) => ({ at: [s.mesh.x[l.node], s.mesh.y[l.node]], f: [l.fx, l.fy] }));

describe('track bike FEA, six more parts – loads and meshes', () => {
  it('every part is in balance, its mesh sound and solved', () => {
    for (const [name, of] of Object.entries(solutions)) {
      const s = of();
      const list = loadsOf(s);
      const top = Math.max(...list.map(({ f }) => Math.hypot(...f))) * list.length;
      const sum = resultant(list);
      expect(Math.hypot(...sum.f) / top, name).toBeLessThan(1e-9);
      expect(Math.abs(sum.m) / (top * 1000), name).toBeLessThan(1e-9);
      expect(s.fem.converged, name).toBe(true);
      const { x, y, tri } = s.mesh;
      for (let e = 0; e < tri.length; e += 3) {
        const [p, q, r] = [tri[e], tri[e + 1], tri[e + 2]];
        if ((x[q] - x[p]) * (y[r] - y[p]) - (x[r] - x[p]) * (y[q] - y[p]) <= 0) throw new Error(`${name}: element ${e / 3} is turned over`);
      }
    }
    expect(resultant(CRANK_UNIT).m).toBeCloseTo(0, 9);
  });

  it('the pads give the ring one unit of torque', () => {
    const s = ringSolution(ANGLE);
    const pads = loadsOf(s).filter((q) => Math.hypot(...q.at) > ROTOR.pad.rIn - 0.01);
    expect(resultant(pads).m).toBeCloseTo(1, 9);
  });

  it('the convergence plots show what the meshes give, within 5 % of the finest', () => {
    const now = solveMoreStudy();
    for (const k of Object.keys(now) as (keyof typeof now)[]) {
      expect(MORE_CONVERGENCE[k].elements).toEqual(now[k].elements);
      MORE_CONVERGENCE[k].peak.forEach((v, i) => expect(v / now[k].peak[i]).toBeCloseTo(1, 6));
      expect(Math.abs(now[k].peak[2] / now[k].peak[3] - 1), k).toBeLessThan(0.05);
    }
  }, 30_000);
});

describe('track bike FEA, six more parts – against hand calculations', () => {
  it('bar and axle bend like tubes: σ = M·r / I', () => {
    const I = (R: number, r: number): number => (Math.PI / 4) * (R ** 4 - r ** 4);
    // The bar half way between the clamp and the hand's pressure.
    const z = 60;
    const bar = barSolution();
    const b = alongStrip(BAR_STRIP, bar.mesh, bar.fem, BAR_BEAM, 1);
    const i = b.at.findIndex((p) => p[1] > z);
    const [bx, bz] = b.at[i];
    expect(Math.abs(b.fem[i])).toBeCloseTo(((148 - bz) * Math.abs(bx)) / I(11, BORE.bar), 2);
    b.at.forEach((p, k) => {
      if (p[1] > 40 && p[1] < 105) expect(b.beam[k] / b.fem[k], `bar at ${p[1]}`).toBeCloseTo(1, 1);
    });
    // The axle everywhere, away from the four places the forces go in.
    const list = axleForces(at).list;
    const s = axleSolution(at);
    const a = alongStrip(AXLE_STRIP, s.mesh, s.fem, list, 1);
    const top = Math.max(...a.beam.map(Math.abs));
    let n = 0;
    a.at.forEach((p, k) => {
      if (list.some((q) => Math.abs(q.at[1] - p[1]) < 2 * R_AXLE)) return;
      n++;
      expect(Math.abs(a.fem[k] - a.beam[k]) / top, `axle at ${p[1]}`).toBeLessThan(0.03);
    });
    expect(n).toBeGreaterThan(20);
    const left = list[2].f[0];
    expect(top / ((Math.abs(left) * (168 - 110) * Math.abs(a.at[0][0])) / I(R_AXLE, BORE.axle))).toBeCloseTo(1, 1);
  });

  it('the crank pin fillet: the stress concentration of the classification rules (IACS UR M53)', () => {
    const s = crankSolution();
    const D = 2 * CRANK_SHAPE.pin;
    const W = CRANK_SHAPE.web[1] - CRANK_SHAPE.web[0];
    const w = W / D;
    const B = 75; // the web's width half way between shaft and pin
    const b = B / D;
    const r = 3 / D;
    const o = (CRANK_SHAPE.pin + CRANK_SHAPE.main - CRANK_R) / D; // overlap of pin and journal
    const poly = (c: number[]): number => c.reduce((t, v, i) => t + v * w ** i, 0);
    const fsw = poly([-4.1883, 29.2004, -77.5925, 91.9454, -40.0416]) + (1 - o) * poly([9.544, -58.348, 159.3415, -192.5846, 85.2916]) + (1 - o) ** 2 * poly([-3.8399, 25.0444, -70.5571, 87.0328, -39.1832]);
    const alpha = 2.6914 * fsw * (2.179 * w ** 0.7171) * (0.684 - 0.0077 * b + 0.1473 * b * b) * (0.2081 * r ** -0.5231);
    // Nominal: the moment in the middle of the web over the web's section.
    const [, left] = CRANK_UNIT;
    const M = left.f[1] * (PINS.A.z - (CRANK_SHAPE.web[0] + CRANK_SHAPE.web[1]) / 2 - left.at[0]);
    const rule = (alpha * M) / ((B * W * W) / 6);
    let fillet = 0;
    const { x, y, tri } = s.mesh;
    for (let e = 0; e < tri.length / 3; e++) {
      const [z, q] = [x, y].map((v) => (v[tri[3 * e]] + v[tri[3 * e + 1]] + v[tri[3 * e + 2]]) / 3);
      if (Math.hypot(z - (PINS.A.z - CRANK_SHAPE.web[0]), q - (CRANK_R - CRANK_SHAPE.pin)) < 4) fillet = Math.max(fillet, s.fem.vm[e]);
    }
    expect(fillet / rule).toBeGreaterThan(0.75);
    expect(fillet / rule).toBeLessThan(1.25);
  });

  it('caliper and clamp peak where they should: at the inner corner of the bridge, at the rounded corner by a leg', () => {
    const [z, r] = caliperSolution().peakAt;
    expect(Math.abs(z)).toBeLessThan(CALIPER.gap + 0.5);
    expect(Math.abs(r - CALIPER.bridge.rIn)).toBeLessThan(4);
    const [, across] = clampSolution().peakAt;
    expect(Math.abs(across)).toBeGreaterThan(60);
  });
});

describe('track bike FEA, six more parts – the colours on the model', () => {
  const field = (part: number, angles = {}): ((p: Vec3) => number) => superbike.stress!.evaluate({ part, k: 1, brake: 1.1, bump: 1.4 }, 9500, angles).fields[0].stress;
  const s = (x: number, y: number, z: number): Vec3 => [x * S, y * S, z * S];

  it('lie on the part and nowhere else', () => {
    for (const crank of [0, 2]) {
      const f = field(7, { crank });
      for (const { phi, z } of [PINS.A, PINS.B]) {
        const q = CRANK_R - CRANK_SHAPE.pin + 1;
        expect(f(s(q * Math.cos(phi + crank), q * Math.sin(phi + crank), z))).toBeGreaterThan(50);
      }
      expect(f(s(100, 0, 0))).toBe(0);
    }
    const caliper = field(9);
    const r = CALIPER.bridge.rIn + 0.5;
    for (const e of [-1, 1]) expect(caliper(s(FW.x + r * Math.cos(ANGLE), FW.y + r * Math.sin(ANGLE), e * DISC_Z))).toBeGreaterThan(50);
    expect(caliper(s(FW.x - r * Math.cos(ANGLE), FW.y, DISC_Z))).toBe(0);
    const clamp = field(10);
    // Where the analysis has its peak (~38 MPa), by a leg; the same place lower down is not the clamp.
    const [px, pz] = clampSolution().peakAt;
    const p = (y: number): Vec3 => legPoint(px, y, pz).multiplyScalar(S).toArray() as Vec3;
    expect(clamp(p(650))).toBeGreaterThan(20);
    expect(clamp(p(500))).toBe(0);
    const bar = field(11);
    const v = barFrame();
    const onBar = (x: number, z: number, side: 1 | -1): Vec3 => {
      const e = v.elements;
      return s(e[0] * x + e[8] * z + e[12] - RW.x, e[1] * x + e[9] * z + e[13] - RW.y, side * (e[2] * x + e[10] * z + e[14]));
    };
    for (const side of [1, -1] as const) {
      expect(bar(onBar(11, 30, side))).toBeGreaterThan(30);
      expect(bar(onBar(11, 195, side))).toBeLessThan(5);
      expect(bar(onBar(40, 30, side))).toBe(0);
    }
    const axle = field(12);
    expect(axle(s(RW.x + R_AXLE, RW.y, -100))).toBeGreaterThan(150);
    expect(axle(s(RW.x + 40, RW.y, -100))).toBe(0);
  });

  it('the disc is stressed under the pads, wherever the wheel stands', () => {
    for (const wheelF of [0, 0.4, 3]) {
      const f = field(8, { wheelF });
      const mean = (mid: number): number => {
        let t = 0;
        for (let i = -10; i <= 10; i++) for (const r of [120, 133, 147]) t += f(s(r * Math.cos(mid + i * 0.02), r * Math.sin(mid + i * 0.02), DISC_Z));
        return t / 63;
      };
      expect(mean(ANGLE)).toBeGreaterThan(2 * mean(ANGLE + Math.PI));
      expect(f(s(200, 0, DISC_Z))).toBe(0);
    }
  });
});
