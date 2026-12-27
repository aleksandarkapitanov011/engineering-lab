import { describe, expect, it } from 'vitest';
import {
  TETMAJER,
  collarFrictionRadius,
  collarTorque,
  columnBuckling,
  nutFlankPressure,
  nutThreadsNeeded,
  screwEfficiency,
  screwFrictionAngle,
  screwLeadAngle,
  screwThreadTorque,
  trapezoidalThread,
} from '../src/core/engineering';

describe('trapezoidal thread (ISO 2904)', () => {
  it('gives the table sizes of Tr 32 × 6', () => {
    const t = trapezoidalThread(32, 6);
    expect(t.ac).toBe(0.5);
    expect(t.d2).toBe(29);
    expect(t.d3).toBe(25);
    expect(t.D1).toBe(26);
    expect(t.D4).toBe(33);
    expect(t.H1).toBe(3);
    expect(t.A3).toBeCloseTo(490.87, 2);
  });
  it('takes the crest clearance from the pitch', () => {
    expect(trapezoidalThread(10, 2).ac).toBe(0.25);
    expect(trapezoidalThread(100, 16).ac).toBe(1);
    expect(trapezoidalThread(20, 4).d3).toBe(15.5);
  });
  it('rejects impossible inputs', () => {
    expect(() => trapezoidalThread(10, 12)).toThrow(RangeError);
    expect(() => trapezoidalThread(-1, 6)).toThrow(RangeError);
  });
});

describe('torque, efficiency and self-locking', () => {
  const phi = screwLeadAngle(6, 29);
  const rho = screwFrictionAngle(0.1);
  it('lead and friction angles by hand', () => {
    expect(phi).toBeCloseTo(3.768, 3);
    expect(rho).toBeCloseTo(5.911, 3);
    expect(screwLeadAngle(6, 29, 2)).toBeCloseTo(7.503, 3);
    // A square thread has no wedge: ρ′ = atan μ.
    expect(screwFrictionAngle(0.1, 0)).toBeCloseTo(5.711, 3);
  });
  it('the torque to raise and to lower 30 kN', () => {
    const t = screwThreadTorque(30000, 29, phi, rho);
    expect(t.raise).toBeCloseTo(74.19, 1);
    expect(t.lower).toBeCloseTo(16.28, 1);
    // Without friction the raising torque is the work F·P per turn.
    expect(screwThreadTorque(30000, 29, phi, 0).raise).toBeCloseTo((30000 * 6) / (2 * Math.PI * 1000), 6);
    // A steep thread runs down by itself: the lowering torque turns negative.
    expect(screwThreadTorque(30000, 29, 10, rho).lower).toBeLessThan(0);
  });
  it('the efficiency both ways', () => {
    const e = screwEfficiency(phi, rho);
    expect(e.eta).toBeCloseTo(0.3862, 3);
    expect(e.etaBack).toBeCloseTo(-0.568, 2);
    expect(e.selfLocking).toBe(true);
    expect(screwEfficiency(10, rho).selfLocking).toBe(false);
    // η is the work out over the work in.
    const t = screwThreadTorque(30000, 29, phi, rho).raise;
    expect(e.eta).toBeCloseTo((30000 * 6) / (2 * Math.PI * t * 1000), 6);
  });
  it('the collar friction', () => {
    expect(collarFrictionRadius(36, 16)).toBeCloseTo(13.641, 3);
    expect(collarFrictionRadius(30, 0)).toBeCloseTo(10, 9);
    expect(collarTorque(30000, 0.12, 36, 16)).toBeCloseTo(49.1, 1);
  });
});

describe('the nut and the column', () => {
  it('flank pressure and the threads needed', () => {
    expect(nutFlankPressure(30000, 29, 3, 11)).toBeCloseTo(9.978, 3);
    expect(nutThreadsNeeded(30000, 29, 3, 10)).toBe(11);
    expect(nutThreadsNeeded(30000, 29, 3, 12)).toBe(10);
  });
  it('Euler, Tetmajer and a short bar', () => {
    const e = columnBuckling(300, 25, 2, 210000, TETMAJER.E335);
    expect(e.lambda).toBe(96);
    expect(e.mode).toBe('euler');
    expect(e.sigmaK).toBeCloseTo(224.9, 1);
    const t = columnBuckling(250, 25, 2, 210000, TETMAJER.E335);
    expect(t.lambda).toBe(80);
    expect(t.mode).toBe('tetmajer');
    expect(t.sigmaK).toBeCloseTo(285.4, 1);
    // The two meet near λ_p (the line is a fit, so not exactly).
    expect(Math.abs(columnBuckling(222.5, 25, 2, 210000, TETMAJER.E335).sigmaK - 280)).toBeLessThan(25);
    expect(columnBuckling(100, 25, 1, 210000, TETMAJER.S235).mode).toBe('short');
  });
});
