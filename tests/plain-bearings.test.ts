import { describe, expect, it } from 'vitest';
import {
  bearingAt,
  filmFor,
  heatBalance,
  housingArea,
  oilViscosity,
  oilViscosityNu,
  petroffMu,
  solveFilm,
  sommerfeld,
  transitionSpeed,
} from '../src/core/engineering';

/** Raimondi–Boyd, full journal bearing, L/D = 1 (as tabulated in Shigley): S, f·r/c, Q/(r·c·N·L), Qs/Q, φ, p_max/p̄. */
const RB = [
  { eps: 0.6, S: 0.121, f: 3.22, Q: 4.33, Qs: 0.68, phi: 50.58, pk: 1 / 0.415 },
  { eps: 0.8, S: 0.0446, f: 1.7, Q: 4.62, Qs: 0.842, phi: 36.24, pk: 1 / 0.31 },
  { eps: 0.9, S: 0.0188, f: 1.05, Q: 4.74, Qs: 0.919, phi: 26.45, pk: 1 / 0.247 },
];
const near = (a: number, b: number, rel: number): void => expect(Math.abs(a / b - 1)).toBeLessThan(rel);

describe('the film from the Reynolds equation, against Raimondi–Boyd', () => {
  for (const r of RB) {
    const f = solveFilm(r.eps, 1);
    it(`ε ${r.eps}: Sommerfeld number and friction within 3 %`, () => {
      // DIN So = 1 / (2π·S); μ/ψ = f·r/c.
      near(1 / (2 * Math.PI * f.So), r.S, 0.03);
      near(f.muPsi, r.f, 0.03);
    });
    it(`ε ${r.eps}: side flow share and peak pressure within 3 %, attitude angle within 3°`, () => {
      near(f.peakRatio, r.pk, 0.03);
      near(f.sideShare, r.Qs, 0.03);
      expect(Math.abs(f.beta - r.phi)).toBeLessThan(3);
    });
    // The least accurate output: the flow is taken at the inlet, on the coarse grid there (5 … 9 % high).
    it(`ε ${r.eps}: oil drawn in within 10 %`, () => {
      near(2 * Math.PI * f.flowIn, r.Q, 0.1);
    });
  }
  it('the pressure is never below ambient and the film ends after the narrowest gap', () => {
    const f = solveFilm(0.7, 0.75);
    expect(Math.min(...f.field)).toBeGreaterThanOrEqual(0);
    expect(f.peakAt).toBeLessThan(180);
    expect(f.endAt).toBeGreaterThan(180);
  });
  it('a narrower bearing carries less at the same ε (more oil escapes at the sides)', () => {
    expect(solveFilm(0.6, 0.5).So).toBeLessThan(solveFilm(0.6, 1).So);
  });
});

describe('the operating point from the Sommerfeld number', () => {
  it('So by hand: p̄·ψ² / (η·ω)', () => {
    const p = 10000 / (60 * 80);
    const omega = (2 * Math.PI * 1000) / 60;
    expect(sommerfeld(10000, 60, 80, 1.25e-3, 0.016, 1000)).toBeCloseTo((p * 1e6 * 1.25e-3 ** 2) / (0.016 * omega), 9);
  });
  it('interpolates back to a solved ε', () => {
    const f = solveFilm(0.7, 0.75);
    expect(filmFor(f.So, 0.75).eps).toBeCloseTo(0.7, 2);
  });
  it('tends to Petroff for a light load', () => {
    const f = filmFor(0.01, 1);
    expect(f.eps).toBeLessThan(0.02);
    expect(f.muPsi).toBeCloseTo(petroffMu(0.01, 1), 6);
    near(solveFilm(0.1, 1).muPsi, Math.PI / solveFilm(0.1, 1).So, 0.05);
  });
  it('h0 = c·(1 − ε) and the friction power μ·F·v', () => {
    const p = bearingAt(10000, 60, 80, 1.25e-3, 68, 1000, 70);
    expect(p.h0).toBeCloseTo(0.05 * (1 - p.film.eps) * 1000, 9);
    expect(p.Pf).toBeCloseTo(p.mu * 10000 * ((Math.PI * 80 * 1000) / 60000), 9);
  });
});

describe('oil, heat and the limit of the film', () => {
  it('ISO VG: the grade at 40 °C, the typical value at 100 °C, about 20 mm²/s at 70 °C for VG 68', () => {
    expect(oilViscosityNu(68, 40)).toBeCloseTo(68, 6);
    expect(oilViscosityNu(68, 100)).toBeCloseTo(8.7, 6);
    const n70 = oilViscosityNu(68, 70);
    expect(n70).toBeGreaterThan(17);
    expect(n70).toBeLessThan(23);
    expect(oilViscosity(68, 40)).toBeCloseTo(68e-6 * 870 * (1 - 0.00065 * 25), 9);
  });
  it('the heat balance: the friction equals the heat given off', () => {
    const env = { area: housingArea(280, 120), alpha: 15, ambient: 30 };
    const p = heatBalance(10000, 60, 80, 1.25e-3, 68, 1000, env);
    near(p.Pf, env.alpha * env.area * (p.T - env.ambient), 0.01);
    // Better cooling – a cooler bearing and a thicker film.
    const cool = heatBalance(10000, 60, 80, 1.25e-3, 68, 1000, { ...env, alpha: 30 });
    expect(cool.T).toBeLessThan(p.T);
    expect(cool.h0).toBeGreaterThan(p.h0);
  });
  it('the housing area of DIN 31652-1', () => {
    expect(housingArea(280, 120)).toBeCloseTo((Math.PI * 280 * (120 + 140)) / 1e6, 12);
  });
  it('the transition speed is where the film reaches h_lim', () => {
    const n = transitionSpeed(10000, 60, 80, 1.25e-3, 68, 70, 7);
    near(bearingAt(10000, 60, 80, 1.25e-3, 68, n, 70).h0, 7, 0.01);
  });
});
