/** The heat section of the bike: the water and the radiators. */
import { describe, expect, it } from 'vitest';
import { superbike } from '../src/mechanisms/superbike';
import { MAIN_SHARE, along, heatIn, settles, waterHeat, waterRun, wayMain, type WaterRide } from '../src/mechanisms/superbike/heatRadiatorCase';
import { S } from '../src/mechanisms/superbike/params';
import { COOL, radiatorUA } from '../src/mechanisms/superbike/physicsMore';
import { LOWER, MAIN, frame } from '../src/mechanisms/superbike/radiator';

const RIDE: WaterRide = { v: 160, gas: 0.3, ride: 5, stand: 8, fan: true, air: 25 };

describe('the water', () => {
  it('energy: what the engine gave is in the water or in the air', () => {
    for (const q of [RIDE, { ...RIDE, v: 80, gas: 0.15 }, { ...RIDE, fan: false }]) {
      const d = waterHeat(q);
      const dt = d.t[1];
      let sum = 0;
      for (let m = 0; m < d.t.length - 1; m++) {
        sum += (d.into[m] - d.out[m]) * dt;
        expect(Math.abs(sum - COOL.C * (d.hot[m + 1] - d.hot[0]))).toBeLessThan(1);
      }
    }
  });

  it('riding on it settles at T₀ + Q / UA once the thermostat is open; a shorter step changes nothing', () => {
    const T = settles(160, 0.3, 25);
    expect(T).toBeCloseTo(25 + heatIn(0.3) / radiatorUA(160, false), 6);
    const d = waterHeat({ ...RIDE, ride: 15 });
    expect(d.hot[Math.round(d.parked / d.t[1]) - 1]).toBeCloseTo(T, 1);
    const fine = waterHeat(RIDE, 0.1);
    expect(fine.peak).toBeCloseTo(waterHeat(RIDE).peak, 0);
  });

  it('standing: with the fans it swings between their switches, without them it boils in the end and stays there', () => {
    const d = waterHeat({ ...RIDE, stand: 20 });
    expect(d.fan.includes(1)).toBe(true);
    expect(Math.max(...d.hot)).toBeLessThan(COOL.fanOn + 1);
    const none = waterHeat({ ...RIDE, stand: 20, fan: false, air: 40 });
    expect(Math.max(...none.hot)).toBe(COOL.boil);
    expect(none.peak).toBeGreaterThan(COOL.boil + 5);
    expect(waterRun(none.ride).warnings.some((w) => w.level === 'error')).toBe(true);
    expect(waterRun(none.ride).checks()[0].safety).toBeLessThan(1);
  });

  it('slower, harder and hotter days make it warmer; a day on the road and a track lap hold', () => {
    const T = settles(160, 0.3, 25);
    expect(settles(100, 0.3, 25)).toBeGreaterThan(T);
    expect(settles(160, 0.5, 25)).toBeGreaterThan(T);
    expect(settles(160, 0.3, 40)).toBeGreaterThan(T);
    for (const q of [RIDE, { ...RIDE, v: 80, gas: 0.1 }]) for (const c of waterRun(q).checks()) expect(c.safety, c.label.en).toBeGreaterThan(1);
  });
});

describe('the radiators', () => {
  it('the water cools evenly by share of the heat: from hot to cold along the way, never under the air', () => {
    expect(along(95, 83, 25, 0)).toBeCloseTo(95, 9);
    expect(along(95, 83, 25, 1)).toBeCloseTo(83, 9);
    expect(((along(95, 83, 25, 0.5) - 25) / 70) ** 2).toBeCloseTo(58 / 70, 9);
    expect(wayMain(0, 0.9)).toBe(0);
    expect(wayMain(1, 0.9)).toBeCloseTo(wayMain(1, 0.1), 9);
    expect(wayMain(0, 0.1)).toBe(1);
    expect(MAIN_SHARE).toBeGreaterThan(0.7);
    expect(MAIN_SHARE).toBeLessThan(0.9);
  });

  it('the colours sit on the two cores and the hoses, hot where the water comes in', () => {
    const c = superbike.heat!.cases.find((q) => q.id === 'radiator')!;
    const r = c.run(Object.fromEntries(c.params.map((p) => [p.id, p.default])), {});
    const { place } = r.fields[0];
    const T = new Float32Array(r.map.w * r.map.h);
    r.temperatures(200, T);
    const at = (p: [number, number, number] | null): number => {
      const q = place(p!)!;
      return T[Math.floor(q[1] * r.map.h) * r.map.w + Math.floor(q[0] * r.map.w)];
    };
    const point = (p: typeof MAIN, t: number, z: number, a = 0): [number, number, number] => {
      const { up, fwd, h } = frame(p);
      return [(p.bottom.x + up.x * t * h + fwd.x * a) * S, (p.bottom.y + up.y * t * h + fwd.y * a) * S, z * S];
    };
    const d = r as ReturnType<typeof waterRun>;
    const m = Math.round(200 / d.heat.t[1]);
    expect(at(point(MAIN, 0.9, -100))).toBeCloseTo(d.heat.hot[m], 0);
    expect(at(point(MAIN, 0.1, -100))).toBeCloseTo(d.heat.cold[m], 0);
    expect(at(point(MAIN, 0.9, 60))).toBeLessThan(at(point(MAIN, 0.9, -60)));
    expect(at(point(MAIN, 0.1, -60))).toBeLessThan(at(point(MAIN, 0.1, 60)));
    expect(at(point(LOWER, 0.5, 30))).toBeLessThan(at(point(LOWER, 0.5, -30)));
    expect(at(point(MAIN, 0.9, -(MAIN.half[1] + 8), -35))).toBeCloseTo(d.heat.hot[m], 0);
    expect(at([830 * S, 620 * S, -50 * S])).toBeCloseTo(d.heat.hot[m], 0);
    // The stone guard in front and the fans behind are not the radiator.
    expect(place(point(MAIN, 0.5, 0, MAIN.thick / 2 + 7))).toBeNull();
    expect(place(point(MAIN, 0.3, 50, -MAIN.thick / 2 - 22))).toBeNull();
  });
});
