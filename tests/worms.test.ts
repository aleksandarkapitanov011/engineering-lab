import { describe, expect, it } from 'vitest';
import {
  gearboxOilTemperature,
  reducedModulus,
  wormContactStress,
  wormDeflection,
  wormEfficiency,
  wormForces,
  wormFriction,
  wormPair,
  wormSlidingSpeed,
} from '../src/core/engineering';

describe('worm pair geometry (DIN 3975)', () => {
  const g = wormPair({ m: 5, z1: 2, q: 10, z2: 40 });
  it('gives the reference sizes by hand', () => {
    expect(g.d1).toBe(50);
    expect(g.d2).toBe(200);
    expect(g.a).toBe(125);
    expect(g.i).toBe(20);
    expect((g.gamma * 180) / Math.PI).toBeCloseTo(11.3099, 3);
    expect(g.px).toBeCloseTo(15.708, 3);
    expect(g.pz).toBeCloseTo(31.416, 3);
    expect(g.da1).toBe(60);
    expect(g.df1).toBe(38);
    expect(g.da2).toBe(210);
    expect(g.df2).toBe(188);
  });
  it('the axial pressure angle is larger than the normal one', () => {
    expect(g.alphaX).toBeGreaterThan(g.alphaN);
    expect(Math.tan(g.alphaX)).toBeCloseTo(Math.tan(g.alphaN) / Math.cos(g.gamma), 12);
  });
  it('rejects impossible inputs', () => {
    expect(() => wormPair({ m: 5, z1: 0, q: 10, z2: 40 })).toThrow(RangeError);
    expect(() => wormPair({ m: 5, z1: 2, q: 2, z2: 40 })).toThrow(RangeError);
    expect(() => wormPair({ m: -1, z1: 2, q: 10, z2: 40 })).toThrow(RangeError);
  });
});

describe('friction, efficiency and self-locking', () => {
  it('sliding speed: π·50·1450/60000/cos γ', () => {
    const g = wormPair({ m: 5, z1: 2, q: 10, z2: 40 });
    expect(wormSlidingSpeed(50, 1450, g.gamma)).toBeCloseTo((Math.PI * 50 * 1450) / 60000 / Math.cos(g.gamma), 12);
    expect(wormSlidingSpeed(50, 0, g.gamma)).toBe(0);
  });
  it('friction falls with the sliding speed and follows the table', () => {
    expect(wormFriction(0)).toBe(0.12);
    expect(wormFriction(1)).toBe(0.048);
    expect(wormFriction(1.5)).toBeCloseTo(0.043, 12);
    expect(wormFriction(40)).toBe(0.018);
    for (let v = 0; v < 12; v += 0.5) expect(wormFriction(v + 0.5)).toBeLessThanOrEqual(wormFriction(v));
  });
  it('efficiency by hand: tan γ / tan(γ + ρ′)', () => {
    const gamma = Math.atan(0.2);
    const r = wormEfficiency(gamma, 0.03);
    const rho = Math.atan(0.03 / Math.cos((20 * Math.PI) / 180));
    expect(r.rho).toBeCloseTo(rho, 12);
    expect(r.eta).toBeCloseTo(0.2 / Math.tan(gamma + rho), 12);
    expect(r.eta).toBeGreaterThan(0.84);
    expect(r.eta).toBeLessThan(0.86);
    expect(r.selfLocking).toBe(false);
  });
  it('a single-start worm with a steep friction angle locks itself', () => {
    const r = wormEfficiency(Math.atan(1 / 12), 0.12);
    expect(r.selfLocking).toBe(true);
    expect(r.etaBack).toBeLessThanOrEqual(0);
    // Without friction the efficiency is 1 both ways.
    const ideal = wormEfficiency(Math.atan(0.2), 0);
    expect(ideal.eta).toBeCloseTo(1, 12);
    expect(ideal.etaBack).toBeCloseTo(1, 12);
  });
});

describe('forces, contact, deflection and heat', () => {
  const gamma = Math.atan(0.2);
  it('the forces balance the torques with the efficiency', () => {
    const T1 = 49.4;
    const f = wormForces(T1, 50, gamma, 0.03);
    expect(f.Ft1).toBeCloseTo((2000 * T1) / 50, 9);
    expect(f.Fa2).toBe(f.Ft1);
    expect(f.Fa1).toBe(f.Ft2);
    // T₂ = F_t2·d₂/2000 equals T₁·i·η.
    const eta = wormEfficiency(gamma, 0.03).eta;
    expect((f.Ft2 * 200) / 2000).toBeCloseTo(T1 * 20 * eta, 6);
    expect(f.Fr).toBeGreaterThan(0.3 * f.Ft2);
    expect(f.Fr).toBeLessThan(0.45 * f.Ft2);
  });
  it('reduced modulus of steel on bronze', () => {
    expect(reducedModulus(210000, 0.3, 210000, 0.3)).toBeCloseTo(210000 / 0.91, 6);
    const e = reducedModulus(210000, 0.3, 88300, 0.35);
    expect(e).toBeGreaterThan(130000);
    expect(e).toBeLessThan(145000);
  });
  it('contact stress grows as the root of the torque', () => {
    const s1 = wormContactStress(850, 125, 140000, 1);
    expect(s1).toBeCloseTo((4 / Math.PI) * Math.sqrt((850 * 1000 * 140000) / 125 ** 3), 9);
    expect(wormContactStress(4 * 850, 125, 140000, 1)).toBeCloseTo(2 * s1, 9);
  });
  it('deflection and oil temperature by hand', () => {
    const I = (Math.PI * 38 ** 4) / 64;
    expect(wormDeflection(9000, 250, 38)).toBeCloseTo((9000 * 250 ** 3) / (48 * 210000 * I), 12);
    expect(gearboxOilTemperature(1000, 0.8, 20)).toBeCloseTo(82.5, 12);
    expect(() => gearboxOilTemperature(1000, 0, 20)).toThrow(RangeError);
  });
});
