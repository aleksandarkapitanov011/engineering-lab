import { describe, expect, it } from 'vitest';
import {
  CAST_IRON_ELASTIC,
  axialFitForce,
  boreGrowth,
  fitCompliance,
  fitInterference,
  fitPressure,
  holeLimits,
  hubStressAt,
  hubStresses,
  interferenceFor,
  interferenceForTorque,
  shaftLimits,
  shrinkFitPressure,
  shrinkTemperature,
  slipTorque,
  smoothingLoss,
} from '../src/core/engineering';

describe('ISO 286 limits', () => {
  it('gives the table values on ø50', () => {
    expect(holeLimits(7, 50)).toEqual({ lower: 0, upper: 25 });
    expect(shaftLimits('s', 6, 50)).toEqual({ lower: 43, upper: 59 });
    expect(shaftLimits('u', 6, 50)).toEqual({ lower: 70, upper: 86 });
    expect(shaftLimits('k', 6, 50)).toEqual({ lower: 2, upper: 18 });
  });
  it('takes the range from the size (over … up to and including)', () => {
    expect(shaftLimits('u', 6, 40).lower).toBe(60);
    expect(shaftLimits('u', 6, 40.1).lower).toBe(70);
    expect(shaftLimits('s', 6, 60)).toEqual({ lower: 53, upper: 72 });
    expect(holeLimits(7, 60).upper).toBe(30);
    expect(() => shaftLimits('s', 6, 25)).toThrow(RangeError);
    expect(() => holeLimits(7, 90)).toThrow(RangeError);
  });
  it('makes H7/s6 an interference fit and H7/k6 a transition fit', () => {
    expect(fitInterference(holeLimits(7, 50), shaftLimits('s', 6, 50))).toEqual({ min: 18, max: 59 });
    const k = fitInterference(holeLimits(7, 50), shaftLimits('k', 6, 50));
    expect(k.min).toBe(-23);
    expect(k.max).toBe(18);
  });
});

describe('pressure and stresses (Lamé)', () => {
  const g = { d: 50, D: 85 };
  it('loses 0.4·ΣRz on smoothing', () => {
    expect(smoothingLoss(4, 6.3)).toBeCloseTo(4.12, 9);
    expect(smoothingLoss(4, 6.3, 0.8)).toBeCloseTo(8.24, 9);
  });
  it('matches the closed form for equal steels and a solid shaft', () => {
    const delta = 59 - smoothingLoss(4, 6.3);
    const q2 = (50 / 85) ** 2;
    expect(fitPressure(delta, g)).toBeCloseTo(((210000 * delta) / 1000 / 100) * (1 - q2), 9);
    expect(fitPressure(delta, g)).toBeCloseTo(75.37, 2);
    expect(fitPressure(delta, g)).toBeCloseTo(shrinkFitPressure(delta / 1000, 50, 85), 9);
    expect(fitPressure(-5, g)).toBe(0);
  });
  it('is the inverse of interferenceFor', () => {
    expect(interferenceFor(fitPressure(30, g), g)).toBeCloseTo(30, 9);
  });
  it('gives a lower pressure in a soft cast iron hub and on a hollow shaft', () => {
    expect(fitPressure(40, g, CAST_IRON_ELASTIC)).toBeLessThan(fitPressure(40, g) * 0.6);
    expect(fitPressure(40, { ...g, di: 25 })).toBeLessThan(fitPressure(40, g));
    expect(fitCompliance({ ...g, di: 0 })).toBeCloseTo(fitCompliance(g), 12);
    expect(() => fitCompliance({ d: 50, D: 50 })).toThrow(RangeError);
  });
  it('gives the hub stresses at the bore and outside', () => {
    const p = 75.37;
    const s = hubStresses(p, 50, 85);
    const q2 = (50 / 85) ** 2;
    expect(s.hoopBore).toBeCloseTo((p * (1 + q2)) / (1 - q2), 9);
    expect(s.hoopBore).toBeCloseTo(155.1, 1);
    expect(s.radialBore).toBe(-p);
    expect(s.tresca).toBeCloseTo((2 * p) / (1 - q2), 9);
    expect(s.vonMises).toBeCloseTo(203.6, 1);
    expect(s.hoopOutside).toBeCloseTo(s.hoopBore - p, 9);
    const atBore = hubStressAt(p, 50, 85, 25);
    expect(atBore.hoop).toBeCloseTo(s.hoopBore, 9);
    expect(atBore.radial).toBeCloseTo(-p, 9);
    expect(hubStressAt(p, 50, 85, 42.5).radial).toBeCloseTo(0, 9);
    expect(() => hubStressAt(p, 50, 85, 20)).toThrow(RangeError);
  });
});

describe('torque, force and heating', () => {
  it('holds μ·p·π·d²·L/2', () => {
    expect(slipTorque(19.1, 50, 60, 0.15)).toBeCloseTo((0.15 * 19.1 * Math.PI * 2500 * 60) / 2000, 9);
    expect(slipTorque(19.1, 50, 60, 0.15)).toBeCloseTo(675.0, 1);
    expect(axialFitForce(75.37, 50, 60, 0.1)).toBeCloseTo(71030, -1);
  });
  it('finds the interference a torque needs', () => {
    const g = { d: 50, D: 85 };
    const delta = interferenceForTorque(420, g, 60, 0.15, 1.5);
    expect(slipTorque(fitPressure(delta, g), 50, 60, 0.15)).toBeCloseTo(1.5 * 420, 6);
  });
  it('heats the hub to let the largest shaft in with a joining clearance', () => {
    expect(shrinkTemperature(59, 50)).toBeCloseTo(20 + 0.109 / (11e-6 * 50), 9);
    expect(shrinkTemperature(59, 50)).toBeCloseTo(218.2, 1);
    expect(boreGrowth(50, shrinkTemperature(59, 50))).toBeCloseTo(59 + 50, 9);
    expect(shrinkTemperature(-10, 50, 11e-6, 20, 0)).toBe(20);
  });
});
