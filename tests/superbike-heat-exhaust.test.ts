/** The heat section of the bike: the exhaust. */
import { describe, expect, it } from 'vitest';
import { CARBON, GAS, PACKING, SILENCER, exhaustHeat, inside, layout, outside, packingAt, pipes, sleeveAt, type ExhaustHeat, type ExhaustRide, type Name } from '../src/mechanisms/superbike/heatExhaust';
import { exhaustRun, placeOn } from '../src/mechanisms/superbike/heatExhaustCase';
import { gasCycle } from '../src/mechanisms/superbike/heatGas';
import { S } from '../src/mechanisms/superbike/params';
import { DIR, FRONT, LEN, SIDE } from '../src/mechanisms/superbike/silencer';

const HARD: ExhaustRide = { n: 12000, load: 1, v: 200, pull: 60, stand: 180, idles: false, air: 25 };
const at = layout();
const { pipes: P, joins } = pipes();
const T = (d: ExhaustHeat, s: number, c: number): number => d.T[Math.round(s) * at.width + c];

describe('the exhaust pipes', () => {
  it('energy: what the gas brings leaves with it, goes to the air or stays in the metal', () => {
    for (const q of [HARD, { ...HARD, idles: true }, { ...HARD, n: 8000, load: 0.4, v: 100 }]) {
      const d = exhaustHeat(q);
      let sum = 0;
      let through = 0;
      // (The moment of stopping is left out: the numbers jump there.)
      for (let i = 0; i < 58; i++) {
        const net = (m: number): number => d.brings[m] - d.gives[m] - d.leaves[m];
        sum += (net(i) + net(i + 1)) / 2;
        through += d.brings[i];
      }
      expect(Math.abs(sum - (d.held[58] - d.held[0])) / through).toBeLessThan(0.003);
    }
  });

  it('the gas only gets cooler on its way, and mixes where the riser joins', () => {
    const d = exhaustHeat(HARD);
    for (const name of ['A', 'one', 'upper'] as Name[]) for (let i = 1; i < P[name].n; i++) expect(T(d, 50, at.gas[name] + i)).toBeLessThan(T(d, 50, at.gas[name] + i - 1));
    const mixed = (T(d, 50, at.gas.lower + joins - 1) + 2 * T(d, 50, at.gas.one + P.one.n - 1)) / 3;
    expect(Math.abs(T(d, 50, at.gas.lower + joins) - mixed)).toBeLessThan(6);
    expect(T(d, 50, at.gas.A)).toBeLessThan(gasCycle(12000, 1).exhaust);
  });

  it('a long steady ride: the wall by hand, between the gas and the wind', () => {
    const d = exhaustHeat({ ...HARD, pull: 120 });
    const i = Math.floor(P.one.n / 2);
    const [gas, wall] = [T(d, 119, at.gas.one + i), T(d, 119, at.wall.one + i)];
    const hi = inside(2 * gasCycle(12000, 1).flow, P.one.r[i], 250 + i * P.one.ds);
    const ho = outside(200 * P.one.wind[i], P.one.r[i]);
    const out = ho * (wall - 25) + 0.5 * 5.67e-8 * ((wall + 273.15) ** 4 - 298.15 ** 4);
    expect(hi * (gas - wall)).toBeCloseTo(out, -Math.log10(0.05 * out));
  });

  it('the films are of the usual size, and grow with the stream', () => {
    const f = gasCycle(12000, 1).flow;
    expect(inside(f, 21, 1000)).toBeGreaterThan(80);
    expect(inside(f, 21, 0)).toBeLessThan(400);
    expect(inside(2 * f, 21, 1000) / inside(f, 21, 1000)).toBeCloseTo(2 ** 0.8, 1);
    expect(inside(0, 21, 0)).toBe(0);
    expect(outside(0, 21)).toBe(7);
    expect(outside(100, 21)).toBeGreaterThan(outside(50, 21));
    expect(GAS.cp).toBeGreaterThan(1000);
  });
});

describe('the silencers', () => {
  it('stay cool while riding and get hottest only after stopping, when the heat from inside comes through', () => {
    const d = exhaustHeat(HARD);
    const mid = sleeveAt(1, 20);
    expect(T(d, 59, mid)).toBeLessThan(80);
    expect(T(d, 200, mid)).toBeGreaterThan(T(d, 59, mid) + 40);
    const r = exhaustRun(HARD);
    expect(r.warnings.some((w) => w.level === 'info')).toBe(true);
    for (const c of r.checks()) expect(c.safety, c.label.en).toBeGreaterThan(1);
  });

  it('through the packing by hand, once all is steady: ln(R/r) / (2πk)', () => {
    const d = exhaustHeat({ ...HARD, load: 0.5, n: 6000, pull: 1200, stand: 30 });
    const j = 18;
    const thick = packingAt((j + 0.5) * SILENCER.ds);
    const o = at.ring[1] + j * (PACKING.layers + 2);
    const [core, sleeve] = [T(d, 1199, o), T(d, 1199, sleeveAt(1, j))];
    const W = ((core - sleeve) * 2 * Math.PI * PACKING.k) / Math.log((25 + thick) / 25);
    const ho = outside(200 * 0.5, 45);
    const out = 2 * Math.PI * ((25 + thick + 3) / 1000) * (ho * (sleeve - 25) + CARBON.eps * 5.67e-8 * ((sleeve + 273.15) ** 4 - 298.15 ** 4));
    expect(W / out).toBeGreaterThan(0.94);
    expect(W / out).toBeLessThan(1.06);
  });

  it('slower and on a hotter day everything is hotter; easier riding is cooler', () => {
    const top = (q: Partial<ExhaustRide>): number[] => exhaustRun({ ...HARD, ...q }).checks().map((c) => c.stress);
    const base = top({});
    top({ v: 60, air: 40 }).forEach((v, i) => expect(v).toBeGreaterThan(base[i]));
    top({ load: 0.4 }).forEach((v, i) => expect(v).toBeLessThan(base[i]));
  });
});

describe('the exhaust on the model', () => {
  const r = exhaustRun(HARD);
  const map = new Float32Array(r.map.w * r.map.h);
  r.temperatures(50, map);
  const read = (q: [number, number] | null): number => map[Math.floor(q![1] * r.map.h) * r.map.w + Math.min(r.map.w - 1, Math.floor(q![0] * r.map.w))];

  it('each place of a pipe has the temperature of that pipe there', () => {
    for (const name of Object.keys(P) as Name[]) {
      const b = P[name];
      for (let i = 3; i < b.n - 3; i += 5) {
        // On the outside, up across the pipe.
        const [p, q] = [b.at[i], b.at[i + 1]];
        const t = q.clone().sub(p).normalize();
        const n = t.clone().set(-t.y, t.x, 0).normalize().multiplyScalar(b.r[i]);
        const where = placeOn([(p.x + n.x) * S, (p.y + n.y) * S, p.z * S]);
        expect(where, `${name} ${i}`).not.toBeNull();
        // (Where pipes run into each other either may be meant.)
        const others = (Object.keys(P) as Name[]).some((o) => o !== name && P[o].at.some((m) => m.distanceTo(p) < 60));
        if (!others) expect(Math.abs(read(where) - T(r.heat, 50, at.wall[name] + i)), `${name} ${i}`).toBeLessThan(12);
      }
    }
  });

  it('the sleeves of both silencers, and not what else belongs to the part', () => {
    for (const side of [0, 1] as const) {
      const s = LEN * 0.6;
      const q = placeOn([(FRONT.x + DIR.x * s) * S, (FRONT.y + DIR.y * s) * S, ((side ? SIDE : -SIDE) + 45) * S]);
      expect(Math.abs(read(q) - T(r.heat, 50, sleeveAt(side, Math.floor(0.6 * SILENCER.n))))).toBeLessThan(6);
    }
    // The rear master cylinder, beside the pipes.
    expect(placeOn([530 * S, 430 * S, 150 * S])).toBeNull();
    expect(placeOn([500 * S, 450 * S, 150 * S])).toBeNull();
  });
});
