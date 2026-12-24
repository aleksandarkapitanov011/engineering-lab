/** The lap of the track bike: the track closes, hand formulas hold, no tyre does more than it can, the energy adds up. */
import { describe, expect, it } from 'vitest';
import { GRIP, LEAN_MAX, STANDARD, TRACK, cornerSpeed, energy, gap, inertia, lap, makeTrack, placeAt, pull, slowDown, speedUp, vLimiter, type Setup, type Track } from '../src/mechanisms/superbike/lap';
import { B_CG, ETA, FRONT_SHARE, G, H_CG, N_MIN, N_RED, R_DYN, STOPPIE_G, V_REV, WHEELIE_G, leanBike, torque, totalRatio } from '../src/mechanisms/superbike/physics';
import { WHEELBASE } from '../src/mechanisms/superbike/params';

const standard = lap(STANDARD);
const circle = (r: number): Track => {
  const n = 400;
  const ds = (2 * Math.PI * r) / n;
  const at = (f: (a: number) => number): Float64Array => Float64Array.from({ length: n }, (_, i) => f((2 * Math.PI * i) / n));
  return { n, ds, length: n * ds, x: at((a) => r * Math.sin(a)), y: at((a) => r * Math.cos(a)), heading: at((a) => -a), bend: at(() => 1 / r), corners: [] };
};

describe('the track', () => {
  it('comes back to where it began, turned once round to the right', () => {
    const { n, ds, x, y, heading, bend, length } = TRACK;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const d = Math.hypot(x[j] - x[i], y[j] - y[i]);
      expect(d).toBeGreaterThan(0.98 * ds);
      expect(d).toBeLessThan(1.001 * ds);
      if (j) expect(Math.abs(heading[j] - heading[i])).toBeLessThan(ds / 30);
    }
    expect(length).toBeGreaterThan(3500);
    // (The bend adds up to one full turn, also after it was made to come on softly.)
    expect(bend.reduce((a, b) => a + b, 0) * ds).toBeCloseTo(2 * Math.PI, 2);
  });
  it('numbers its corners in the order they come', () => {
    const at = TRACK.corners.map((c) => c.at);
    expect(at.length).toBe(11);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    for (const c of TRACK.corners) expect(Math.sign(TRACK.bend[Math.round(c.at)])).toBe(c.right ? 1 : -1);
  });
});

describe('what the bike can do', () => {
  it('corners at the root of μ·g·R', () => {
    const s: Setup = { ...STANDARD, grip: 1, rider: 1 };
    expect(cornerSpeed(s, 1 / 100).v).toBeCloseTo(Math.sqrt(G * 100), 6);
  });
  it('lifts the front wheel and the rear one where the balance of moments says', () => {
    const sticky: Setup = { ...STANDARD, grip: 5, power: 3, cda: 0 };
    const up = speedUp(sticky, 20, 0);
    expect(up.limit).toBe('wheelie');
    expect(up.force / (sticky.mass * G)).toBeCloseTo(WHEELIE_G, 3);
    const down = slowDown(sticky, 20, 0);
    expect(down.limit).toBe('stoppie');
    expect(down.force / (sticky.mass * G)).toBeCloseTo(STOPPIE_G, 3);
  });
  it('reaches the speed at which the engine only just pushes the air away', () => {
    // A straight without an end: from the speed where the pull falls to the drag it no longer speeds up.
    const s: Setup = { ...STANDARD, power: 0.5 };
    let v = 30;
    for (let i = 0; i < 20000; i++) v += speedUp(s, v, 0).a * 0.02;
    const need = 0.5 * 1.2 * s.cda * v ** 3 + 0.015 * s.mass * G * v;
    expect(pull(s, v).force * v).toBeCloseTo(need, -2);
    expect(v).toBeLessThan(vLimiter(s));
    expect(vLimiter(STANDARD) * 3.6).toBeCloseTo(V_REV, 6);
  });
});

describe('the lap', () => {
  it('of a circle takes 2πR / v', () => {
    for (const r of [60, 120]) {
      const l = lap(STANDARD, circle(r));
      expect(l.time).toBeGreaterThan((2 * Math.PI * r) / cornerSpeed(STANDARD, 1 / r).v);
      // A little slower than the grip alone would let it: holding the speed against the air takes load off the front tyre.
      const { mass, cda } = STANDARD;
      const mu = STANDARD.grip * STANDARD.rider;
      let v = 10;
      for (; ; v += 0.001) {
        const F = 0.5 * 1.2 * cda * v * v + 0.015 * mass * G;
        const front = mass * G * FRONT_SHARE - (F * H_CG * Math.cos(Math.atan((v * v) / r / G))) / WHEELBASE;
        if (((mass * v * v) / r) * FRONT_SHARE > mu * front) break;
      }
      expect(l.time / ((2 * Math.PI * r) / v)).toBeCloseTo(1, 2);
    }
  });
  it('never asks more of a tyre than it holds', () => {
    const s = STANDARD;
    const mu = s.grip * s.rider;
    let worst = 0;
    for (let i = 0; i < TRACK.n; i++) {
      const j = (i + 1) % TRACK.n;
      const v2 = (standard.v[i] ** 2 + standard.v[j] ** 2) / 2;
      const side = v2 * Math.abs(TRACK.bend[i] + TRACK.bend[j]) / 2;
      const W = s.mass * G;
      const shift = (standard.force[i] * (H_CG / WHEELBASE)) * Math.cos(Math.atan(side / G));
      const [front, rear] = [(W * B_CG) / WHEELBASE - shift, W * (1 - B_CG / WHEELBASE) + shift];
      expect(front).toBeGreaterThan(-0.03 * W);
      expect(rear).toBeGreaterThan(-0.03 * W);
      const across = s.mass * side;
      // Driving: only the rear tyre pulls. Braking: both together.
      const used = standard.force[i] > 0 ? Math.hypot(standard.force[i], across * (1 - FRONT_SHARE)) / (mu * rear) : Math.hypot(standard.force[i], across) / (mu * W);
      worst = Math.max(worst, used);
    }
    expect(worst).toBeGreaterThan(0.97);
    expect(worst).toBeLessThan(1.04);
  });
  it('gives the air, the tyres and the brakes just what the engine puts in', () => {
    const e = energy(standard);
    expect((e.air + e.rolling + e.brakes) / e.engine).toBeCloseTo(1, 6);
  });
  it('hardly changes with finer steps', () => {
    for (const ds of [8, 2, 1]) expect(Math.abs(lap(STANDARD, makeTrack(ds)).time / standard.time - 1)).toBeLessThan(0.006);
  });
  it('is faster with more grip, more power, less mass and less drag', () => {
    const than = (change: Partial<Setup>): number => lap({ ...STANDARD, ...change }).time - standard.time;
    expect(than({ grip: GRIP.road })).toBeGreaterThan(5);
    expect(than({ grip: GRIP.wet })).toBeGreaterThan(20);
    expect(than({ power: 1.1 })).toBeLessThan(-0.1);
    expect(than({ mass: STANDARD.mass - 20 })).toBeLessThan(-0.05);
    expect(than({ cda: STANDARD.cda * 0.9 })).toBeLessThan(-0.05);
  });
  it('looks like the lap of a fast bike', () => {
    expect((TRACK.length / standard.time) * 3.6).toBeGreaterThan(135);
    expect((TRACK.length / standard.time) * 3.6).toBeLessThan(170);
    expect(Math.max(...standard.v) * 3.6).toBeGreaterThan(280);
    expect(Math.min(...standard.v) * 3.6).toBeGreaterThan(55);
    expect(Math.min(...standard.a)).toBeGreaterThan(-1.75 * G);
  });
  it('changes gear one by one, with the engine strong enough and below its limiter', () => {
    for (const l of [standard, lap({ ...STANDARD, grip: GRIP.wet }), lap({ ...STANDARD, teeth: 46, power: 0.6 })]) {
      let changes = 0;
      for (let i = 0; i < TRACK.n; i++) {
        const step = Math.abs(l.gear[(i + 1) % TRACK.n] - l.gear[i]);
        expect(step).toBeLessThanOrEqual(1);
        changes += step;
        const ratio = totalRatio(l.gear[i] - 1) * (l.setup.teeth / 41);
        expect(l.rpm[i]).toBeCloseTo(Math.min(N_RED, Math.max(N_MIN, (l.v[i] / (2 * Math.PI * R_DYN)) * 60 * ratio)), 3);
        if (l.force[i] > 0) expect((torque(l.rpm[i]) * l.setup.power * ratio * ETA) / R_DYN / l.force[i]).toBeGreaterThan(0.97);
      }
      expect(changes).toBeGreaterThan(8);
      expect(changes).toBeLessThan(60);
    }
  });
  it('never leans further than the footrests allow', () => {
    const flat = lap({ ...STANDARD, rider: 1 });
    const most = Math.max(...flat.lean.map(Math.abs));
    expect(most).toBeLessThan(LEAN_MAX + 1e-3);
    expect(most).toBeGreaterThan(LEAN_MAX - 0.01);
    expect(flat.limit).toContain('lean');
    // (Without that limit the tyres would hold more.)
    expect(leanBike(Math.sqrt(GRIP.race * G * 100), 100)).toBeGreaterThan(LEAN_MAX);
  });
});

describe('a moment of the lap', () => {
  it('lies where the bike has got to', () => {
    let last = -1;
    for (let k = 0; k <= 500; k++) {
      const p = placeAt(standard, (k / 500) * standard.time);
      expect(p.s).toBeGreaterThan(last);
      last = p.s;
    }
    for (const i of [0, 100, 777]) {
      expect(placeAt(standard, standard.t[i] + 1e-9).s).toBeCloseTo(i * TRACK.ds, 3);
      expect(placeAt(standard, standard.t[i + 1] - 1e-7).s).toBeCloseTo((i + 1) * TRACK.ds, 2);
    }
  });
  it('is compared with another lap at the same place of the road', () => {
    const g = gap(lap({ ...STANDARD, grip: GRIP.road }), standard);
    expect(g[0]).toBe(0);
    for (let i = 1; i < g.length; i++) expect(g[i]).toBeGreaterThan(g[i - 1] - 0.02);
    expect(inertia(STANDARD)).toBeGreaterThan(STANDARD.mass + 5);
  });
});
