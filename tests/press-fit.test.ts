import { describe, expect, it } from 'vitest';
import { BEARING, D, GEAR, GROOVE, HEAT_MAX, HUB_D, HUB_L, J0, L_EFF, OIL, PEDESTAL, SHOULDER_D, S_SLIP_REQUIRED, TORQUE, Z, analyse, DEFAULT_CONFIG } from '../src/mechanisms/press-fit/params';

describe('shrink-fitted gear: the design', () => {
  it('the fit of the brief: ø50 H7/s6 gives 18 … 59 µm', () => {
    expect(J0.hole).toEqual({ lower: 0, upper: 25 });
    expect(J0.shaft).toEqual({ lower: 43, upper: 59 });
    expect(J0.fit).toEqual({ min: 18, max: 59 });
    // Smoothing 0.4 · (4 + 6.3) µm.
    expect(J0.loss).toBeCloseTo(4.12, 9);
    expect(J0.effMin).toBeCloseTo(13.88, 9);
  });
  it('the pressures by hand: p = E·δ·(1 − Q²) / (2·d)', () => {
    const q2 = (D / HUB_D) ** 2;
    expect(J0.pMin).toBeCloseTo(((210000 * 0.01388) / (2 * D)) * (1 - q2), 6);
    expect(J0.pMin).toBeCloseTo(19.06, 2);
    expect(J0.pMax).toBeCloseTo(75.37, 2);
  });
  it('holds 420 N·m by friction with the asked safety, even at the smallest interference', () => {
    expect(TORQUE).toBeCloseTo(420.2, 1);
    expect(L_EFF).toBe(HUB_L - GROOVE.w);
    expect(J0.Tslip).toBeCloseTo((0.15 * J0.pMin * Math.PI * D * D * L_EFF) / 2000, 9);
    expect(J0.Tslip).toBeGreaterThan(630);
    expect(J0.Sslip).toBeGreaterThanOrEqual(S_SLIP_REQUIRED);
    expect(J0.holds).toBe(true);
    // A lighter fit does not: H7/p6 can come out with almost no interference.
    const p6 = analyse({ ...DEFAULT_CONFIG, zone: 'p' });
    expect(p6.fit.min).toBe(1);
    expect(p6.holds).toBe(false);
    expect(J0.measuredNeeded).toBeLessThan(J0.fit.min);
    expect(p6.measuredNeeded).toBeGreaterThan(p6.fit.min);
  });
  it('the hub and the shaft are strong enough at the largest interference', () => {
    expect(J0.hub.tresca).toBeCloseTo(230.5, 0);
    expect(J0.Shub).toBeGreaterThan(2.5);
    expect(J0.Sshaft).toBeGreaterThan(5);
    // A heavier fit u6 holds far more but loads the hub far more.
    const u6 = analyse({ ...DEFAULT_CONFIG, zone: 'u' });
    expect(u6.Tslip).toBeGreaterThan(2 * J0.Tslip);
    expect(u6.Shub).toBeLessThan(2);
  });
  it('mounting: heat to about 220 °C, or press with 68 kN', () => {
    expect(J0.heat).toBeCloseTo(218.2, 1);
    expect(J0.heat).toBeLessThanOrEqual(HEAT_MAX);
    expect(J0.heatOk).toBe(true);
    expect(J0.pressForce / 1000).toBeCloseTo(67.5, 0);
    expect(J0.oilPressure).toBe(100);
  });
  it('the parts fit together', () => {
    expect(SHOULDER_D).toBeGreaterThan(D);
    expect(SHOULDER_D).toBeLessThan(HUB_D);
    expect(Z.shoulder1).toBe(Z.hub0);
    expect(Z.shaftEnd).toBeGreaterThan(Z.hub1);
    expect(Z.bearing + BEARING.B / 2).toBeLessThanOrEqual(Z.journal1);
    expect(Z.bearing - BEARING.B / 2).toBeGreaterThan(Z.shaftStart);
    expect(Z.bearing + PEDESTAL.width / 2).toBeLessThan(Z.hub0 - 10);
    expect(Z.oilBottom).toBeLessThan(-OIL.radialD / 2);
    expect(GEAR.d).toBe(GEAR.m * GEAR.z);
    expect(GEAR.rimInnerD).toBeLessThan(GEAR.df - 2 * 3 * GEAR.m + 1);
    expect(GEAR.holePcd + GEAR.holeD).toBeLessThan(GEAR.rimInnerD - 4);
    expect(GEAR.holePcd - GEAR.holeD).toBeGreaterThan(HUB_D + 4);
    // The gear clears the floor the pedestal stands on.
    expect(GEAR.da / 2).toBeLessThan(PEDESTAL.axisH - 4);
  });
});
