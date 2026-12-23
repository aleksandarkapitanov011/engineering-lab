import { describe, expect, it } from 'vitest';
import { CONVERGENCE, carrierSolution, solveCarrier, solveStudy, sprocketSolution, tightSeat } from '../src/mechanisms/superbike/stress';
import { plateMesh, slot } from '../src/mechanisms/superbike/fea';
import { CARRIER } from '../src/mechanisms/superbike/brakes';
import { CHAIN_Z, REAR_SEATS } from '../src/mechanisms/superbike/chain';
import { DISC_Z } from '../src/mechanisms/superbike/glb';
import { S, Z_R } from '../src/mechanisms/superbike/params';
import { superbike } from '../src/mechanisms/superbike';
import { bikeForces } from '../src/mechanisms/superbike/forces';

const TOOTH = (2 * Math.PI) / Z_R;
const meshArea = (m: { x: Float64Array; y: Float64Array; tri: Int32Array }): number => {
  let a = 0;
  for (let e = 0; e < m.tri.length; e += 3) {
    const [p, q, r] = [m.tri[e], m.tri[e + 1], m.tri[e + 2]];
    a += ((m.x[q] - m.x[p]) * (m.y[r] - m.y[p]) - (m.x[r] - m.x[p]) * (m.y[q] - m.y[p])) / 2;
  }
  return a;
};

describe('track bike FEA – meshes', () => {
  it('the carrier mesh follows the part: its area matches the ring less the six slots', () => {
    const slotArea = (CARRIER.winOut - CARRIER.winIn) * ((CARRIER.winIn + CARRIER.winOut) / 2) * 2 * CARRIER.winHalf + Math.PI * ((CARRIER.winOut - CARRIER.winIn) / 2) ** 2;
    const exact = Math.PI * (CARRIER.rOut ** 2 - CARRIER.bore ** 2) - CARRIER.windows * slotArea;
    const holes = Array.from({ length: CARRIER.windows }, (_, i) => {
      const a = ((i + 0.5) / CARRIER.windows) * 2 * Math.PI;
      return slot(CARRIER.winIn, CARRIER.winOut, a - CARRIER.winHalf, a + CARRIER.winHalf);
    });
    const m = plateMesh({ rIn: CARRIER.bore, rOut: CARRIER.rOut, holes }, 2.8);
    expect(Math.abs(meshArea(m) - exact) / exact).toBeLessThan(0.015);
  });

  it('every element is turned the same way and has a sound area', () => {
    for (const m of [carrierSolution().mesh, sprocketSolution(tightSeat(0)).mesh]) {
      for (let e = 0; e < m.tri.length; e += 3) {
        const [p, q, r] = [m.tri[e], m.tri[e + 1], m.tri[e + 2]];
        expect(((m.x[q] - m.x[p]) * (m.y[r] - m.y[p]) - (m.x[r] - m.x[p]) * (m.y[q] - m.y[p])) / 2).toBeGreaterThan(1e-4);
      }
    }
  });

  it('the sprocket mesh keeps its teeth: nodes reach out to the tips all round', () => {
    const m = sprocketSolution(tightSeat(0)).mesh;
    const tip = Math.max(...Array.from(m.x, (x, i) => Math.hypot(x, m.y[i])));
    expect(tip).toBeGreaterThan(REAR_SEATS.r + 4);
    for (let k = 0; k < Z_R; k++) {
      const a = REAR_SEATS.phase + (k + 0.5) * TOOTH;
      const out = Array.from(m.x, (x, i) => [Math.hypot(x, m.y[i]), Math.atan2(m.y[i], x)]).filter(([r, b]) => r > REAR_SEATS.r + 2 && Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) < TOOTH / 4);
      expect(out.length).toBeGreaterThan(0);
    }
  });
});

describe('track bike FEA – loads and results', () => {
  it('the unit loads add up: 1 N round the carrier, 1 N of chain pull on the sprocket', () => {
    const c = carrierSolution();
    const moment = c.loads.reduce((t, l) => t + c.mesh.x[l.node] * l.fy - c.mesh.y[l.node] * l.fx, 0);
    expect(moment / CARRIER.rOut).toBeCloseTo(1, 2);
    const s = sprocketSolution(tightSeat(0));
    expect(s.loads.reduce((t, l) => t + Math.hypot(l.fx, l.fy), 0)).toBeCloseTo(1, 6);
  });

  it('the solver converges and the carrier is held at its six bolts', () => {
    const c = carrierSolution();
    expect(c.fem.converged).toBe(true);
    for (let i = 0; i < CARRIER.bolts; i++) {
      const a = (i / CARRIER.bolts) * 2 * Math.PI;
      expect(c.fixed.some((n) => Math.hypot(c.mesh.x[n] - CARRIER.boltR * Math.cos(a), c.mesh.y[n] - CARRIER.boltR * Math.sin(a)) < 3)).toBe(true);
    }
  });

  it('the carrier peak converges: the shown mesh is within 5 % of a finer one', () => {
    const fine = solveCarrier(2.2);
    expect(Math.abs(carrierSolution().peak - fine.peak) / fine.peak).toBeLessThan(0.05);
  });

  it('the convergence plot shows what the eight models give', () => {
    const now = solveStudy();
    for (const part of ['carrier', 'sprocket'] as const) {
      expect(CONVERGENCE[part].elements).toEqual(now[part].elements);
      CONVERGENCE[part].peak.forEach((p, i) => expect(p / now[part].peak[i]).toBeCloseTo(1, 6));
    }
  });

  it('the carrier peaks at a spoke, between the bolt circle and the bobbins', () => {
    const [x, y] = carrierSolution().peakAt;
    const r = Math.hypot(x, y);
    expect(r).toBeGreaterThan(CARRIER.bore + 5);
    expect(r).toBeLessThan(CARRIER.rOut - 5);
  });

  it('the sprocket peaks at the root of the tooth the tight run pulls on', () => {
    const k0 = tightSeat(0);
    const [x, y] = sprocketSolution(k0).peakAt;
    const r = Math.hypot(x, y);
    expect(r).toBeGreaterThan(REAR_SEATS.r - REAR_SEATS.seat - 3);
    expect(r).toBeLessThan(REAR_SEATS.r + 2);
    const rel = Math.atan2(Math.sin(Math.atan2(y, x) - (REAR_SEATS.phase + k0 * TOOTH)), Math.cos(Math.atan2(y, x) - (REAR_SEATS.phase + k0 * TOOTH))) / TOOTH;
    expect(Math.abs(rel)).toBeLessThan(1.5);
  });

  it('the loaded teeth follow the wheel: a turn by one pitch moves the tight seat by one', () => {
    const k = tightSeat(0);
    expect(tightSeat(TOOTH)).toBe((k - 1 + Z_R) % Z_R);
    expect(tightSeat(-TOOTH)).toBe((k + 1) % Z_R);
  });
});

describe('track bike FEA – the view', () => {
  const stress = superbike.stress!;

  it('the carrier stress grows in proportion to the front braking force (more than the deceleration: load transfer)', () => {
    const a = stress.evaluate({ part: 1, k: 1, brake: 0.5 }, 9500, {});
    const b = stress.evaluate({ part: 1, k: 1, brake: 1 }, 9500, {});
    const ratio = b.checks[0].stress / a.checks[0].stress;
    expect(ratio).toBeCloseTo(bikeForces(9500, 0, 1, 80, 60).brake.Bf / bikeForces(9500, 0, 0.5, 80, 60).brake.Bf, 6);
    expect(ratio).toBeGreaterThan(2);
  });

  it('the colours follow the load, not the wheel: the sprocket is hot at the tight run however the wheel stands', () => {
    const z = CHAIN_Z * S;
    for (const wheelR of [0, 0.35, 1.7, -4]) {
      const field = stress.evaluate({ part: 2, k: 1 }, 9500, { wheelR }).fields[0].stress;
      const around = Array.from({ length: 720 }, (_, i) => {
        const a = (i / 720) * 2 * Math.PI;
        const r = (REAR_SEATS.r - REAR_SEATS.seat - 0.5) * S;
        return { a, s: field([r * Math.cos(a), r * Math.sin(a), z]) };
      });
      const hot = around.reduce((b, q) => (q.s > b.s ? q : b));
      // The chain's top run leaves the sprocket at the top.
      expect(Math.abs(hot.a - Math.PI / 2), `wheel at ${wheelR}`).toBeLessThan(0.35);
    }
  });

  it('no throttle, no sprocket stress; full throttle loads it', () => {
    expect(stress.evaluate({ part: 2, k: 1, brake: 1 }, 0, {}).checks[0].stress).toBeLessThan(1);
    expect(stress.evaluate({ part: 2, k: 1, brake: 1 }, 9500, {}).checks[0].stress).toBeGreaterThan(50);
  });

  it('the 3D colours: the carrier is stressed, the tyre is not', () => {
    const r = stress.evaluate({ part: 1, k: 1, brake: 1 }, 9500, {});
    const wheel = r.fields.find((f) => f.partId === 'wheelF')!;
    const z = (DISC_Z - 3.5) * S;
    const spoke = (CARRIER.winIn + CARRIER.winOut) / 2;
    expect(wheel.stress([spoke * S, 0, z])).toBeGreaterThan(1);
    expect(wheel.stress([300 * S, 0, 0])).toBe(0);
    const sprocket = stress.evaluate({ part: 2, k: 1, brake: 1 }, 9500, {}).fields.find((f) => f.partId === 'sprocketR')!;
    expect(sprocket.allowable).toBeGreaterThan(0);
  });
});
