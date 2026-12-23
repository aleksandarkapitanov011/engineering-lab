/** The heat section of the bike, inside the engine: the gas of a working cycle, the piston. */
import { describe, expect, it } from 'vitest';
import { superbike } from '../src/mechanisms/superbike';
import { BORE_R, COMP, CYLS, boreAxis, pinDistance } from '../src/mechanisms/superbike/engine';
import { gasCycle } from '../src/mechanisms/superbike/heatGas';
import { AL2618, PISTON, pistonHeat, pistonRun, pistonSection, type PistonRide } from '../src/mechanisms/superbike/heatPistonCase';
import { runSection, section, type Run } from '../src/mechanisms/superbike/heatSection';
import { S } from '../src/mechanisms/superbike/params';
import { power, torque } from '../src/mechanisms/superbike/physics';
import { AFR_EXACT, AIR_SHOT } from '../src/mechanisms/superbike/physicsRide';

const FULL: PistonRide = { n: 12000, load: 1, pull: 30, jets: true, water: 90 };
/** Heat in less heat out, summed over time, is what the body holds. */
const balance = (d: Run): number => {
  let sum = 0;
  let most = 0;
  for (let m = 1; m < d.t.length; m++) {
    for (const w of Object.values(d.ways)) sum -= w[m] * (d.t[m] - d.t[m - 1]);
    // (The first row of a stretch is the settled start.)
    most = Math.max(most, Math.abs(sum - d.held[m]) / Math.max(1, Math.abs(d.held[m])));
  }
  return most;
};

describe('the gas in a cylinder', () => {
  it('gives the torque of the engine and what friction takes, at every speed', () => {
    for (const n of [6000, 8000, 9500, 11000, 13000]) {
      // Friction and pumping of such an engine: 1–3.5 bar of mean pressure.
      const lost = gasCycle(n, 1).torque - torque(n);
      expect(lost, `${n}`).toBeGreaterThan(8);
      expect(lost, `${n}`).toBeLessThan(45);
    }
  });

  it('pressure and temperature stay within what petrol engines reach; the peak comes soon after the top', () => {
    const g = gasCycle(12000, 1);
    const p = Math.max(...g.p) / 1e5;
    expect(p).toBeGreaterThan(70);
    expect(p).toBeLessThan(120);
    expect(g.p.indexOf(Math.max(...g.p)) - 360).toBeGreaterThan(5);
    expect(g.p.indexOf(Math.max(...g.p)) - 360).toBeLessThan(20);
    expect(Math.max(...g.T)).toBeGreaterThan(2300);
    expect(Math.max(...g.T)).toBeLessThan(2900);
    expect(g.exhaust).toBeGreaterThan(750);
    expect(g.exhaust).toBeLessThan(1050);
  });

  it('the walls take a sound share of the petrol, more at speed and with the throttle open', () => {
    const g = gasCycle(12000, 1);
    const petrol = ((AIR_SHOT * 1e-6) / AFR_EXACT) * 43.5e6 * (12000 / 120);
    expect(g.loss / petrol).toBeGreaterThan(0.05);
    expect(g.loss / petrol).toBeLessThan(0.25);
    expect(g.loss).toBeLessThan(power(12000) / 4);
    expect(gasCycle(14000, 1).loss).toBeGreaterThan(g.loss);
    expect(gasCycle(12000, 0.5).loss).toBeLessThan(g.loss);
  });
});

describe('bodies of revolution', () => {
  it('a thick pipe between hot and cold follows the logarithm', () => {
    const s = section([20, 40], [0, 5], 0.5, () => true, { k: 40, rho: 7800, cp: 480 });
    const run = runSection(s, (f) => (f.side === 'in' ? { h: 1e9, T: 300, way: 'in' } : f.side === 'out' ? { h: 1e9, T: 100, way: 'out' } : null), []);
    for (let c = 0; c < s.n; c++) expect(run.T[c]).toBeCloseTo(300 - (200 * Math.log(s.r[c] / 20)) / Math.log(2), 0);
    expect(run.ways.out[0]).toBeCloseTo((2 * Math.PI * 40 * 0.005 * 200) / Math.log(2), -1);
    expect(run.ways.in[0] + run.ways.out[0]).toBeCloseTo(0, 6);
  });

  it('the volume of the cells is that of the body', () => {
    const s = section([0, 30], [0, 10], 0.5, (r) => r > 10, { k: 1, rho: 1000, cp: 1 });
    expect(s.body.capacity.reduce((a, b) => a + b, 0) / (1000 * Math.PI * (0.03 ** 2 - 0.01 ** 2) * 0.01)).toBeCloseTo(1, 9);
  });
});

describe('the piston', () => {
  it('energy: what comes in is what goes out and what is held', () => {
    expect(balance(pistonHeat(FULL))).toBeLessThan(1e-3);
  });

  it('settles where the gas gives as much as rings, skirt and oil take', () => {
    const d = pistonHeat({ ...FULL, pull: 300 });
    const m = d.t.findIndex((t) => t >= 300 - 1e-9);
    const sum = Object.values(d.ways).reduce((s, w) => s + w[m], 0);
    expect(Math.abs(sum / d.ways.gas[m])).toBeLessThan(1e-3);
    // By hand: the flux of the gas on the crown at its temperature.
    const g = gasCycle(12000, 1);
    const crown = d.T.subarray(m * d.sec.n, (m + 1) * d.sec.n).reduce((s, T, c) => (d.sec.y[c] > COMP - 1 ? s + T * d.sec.r[c] : s), 0) / d.sec.r.reduce((s, r, c) => (d.sec.y[c] > COMP - 1 ? s + r : s), 0);
    const q = g.hMean * (g.feel - crown) * Math.PI * 0.04 ** 2;
    expect(-d.ways.gas[m] / q).toBeGreaterThan(1);
    expect(-d.ways.gas[m] / q).toBeLessThan(1.12);
  });

  it('finer cells and steps change the crown by less than 2 %', () => {
    const top = (d: Run): number => d.T.reduce((a, b) => Math.max(a, b), 0);
    const T = top(pistonHeat(FULL));
    expect(Math.abs(top(pistonHeat(FULL, 0.5)) / T - 1)).toBeLessThan(0.02);
    expect(Math.abs(top(pistonHeat(FULL, 1, 4)) / T - 1)).toBeLessThan(0.02);
  });

  it('hottest in the middle of the crown, coolest at the foot of the skirt; oil, revs and throttle count', () => {
    const top = (o: Partial<PistonRide>): number => Math.max(...pistonHeat({ ...FULL, ...o }).T);
    const d = pistonHeat(FULL);
    const m = d.t.findIndex((t) => t >= 30 - 1e-9);
    const row = d.T.subarray(m * d.sec.n, (m + 1) * d.sec.n);
    expect(d.sec.r[row.indexOf(Math.max(...row))]).toBeLessThan(3);
    expect(d.sec.y[row.indexOf(Math.min(...row))]).toBeLessThan(PISTON.foot + 3);
    // Measured crowns of such engines: 250–330 °C with jets, some 50 K more without.
    expect(top({})).toBeGreaterThan(250);
    expect(top({})).toBeLessThan(330);
    expect(top({ jets: false }) - top({})).toBeGreaterThan(30);
    expect(top({ load: 0.5 })).toBeLessThan(top({}) - 40);
    expect(top({ n: 7000 })).toBeLessThan(top({}) - 15);
    expect(top({ water: 110 })).toBeGreaterThan(top({}));
  });

  it('checks: holds with the oil jets, not without them; the clearance never vanishes at an easy pace', () => {
    for (const c of pistonRun(FULL).checks()) expect(c.safety, c.label.en).toBeGreaterThan(1);
    const dry = pistonRun({ ...FULL, n: 14000, pull: 60, jets: false });
    expect(dry.checks().filter((c) => c.safety < 1).length).toBeGreaterThan(1);
    expect(dry.warnings.length).toBeGreaterThan(0);
    for (const c of pistonRun({ ...FULL, n: 5000, load: 0.3 }).checks()) expect(c.safety).toBeGreaterThan(1.2);
    expect(AL2618.alpha).toBeGreaterThan(21e-6);
  });

  it('colours all four pistons where they stand, not the rods or the pins', () => {
    const c = superbike.heat!.cases.find((q) => q.id === 'piston')!;
    const first = Object.fromEntries(c.params.map((p) => [p.id, p.default]));
    const theta = 1.1;
    const { place } = c.run(first, { crank: theta }).fields[0];
    expect(c.run(first, { crank: theta }).fields).toBe(c.run({ ...first, n: 8000 }, { crank: theta }).fields);
    for (const q of CYLS) {
      const u = boreAxis(q.bank);
      const at = pinDistance(q, theta);
      const p = (up: number, z: number): [number, number, number] => [u.x * (at + up) * S, u.y * (at + up) * S, (q.z + z) * S];
      expect(place(p(COMP, 0))![1]).toBeGreaterThan(0.95);
      expect(place(p(COMP - 2, BORE_R - 1))![0]).toBeGreaterThan(0.95);
      expect(place(p(PISTON.foot, BORE_R - 1))![1]).toBeLessThan(0.05);
      expect(place(p(0, 5))).toBeNull();
      expect(place(p(-60, 0))).toBeNull();
    }
    expect(pistonSection().n).toBeGreaterThan(500);
  });
});
