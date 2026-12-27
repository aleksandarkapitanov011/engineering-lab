import { describe, expect, it } from 'vitest';
import '../src/mechanisms';
import { wormGearbox } from '../src/mechanisms/worm-gearbox';
import { checkMechanism } from '../src/core/quality';
import { checkLesson, lessonAt } from '../src/core/education';
import { GDT_NOTES } from '../src/ui/gdt';
import { CFG0, D0, HOUSING, OIL_MAX, PAIR, WHEEL_SHAFT, WORM_L, WORM_SHAFT, WHEEL_B, wormDrive } from '../src/mechanisms/worm-gearbox/params';

describe('worm gearbox: the design', () => {
  it('the pair of the brief: a = 125, i = 20, γ = 11.3°', () => {
    expect(PAIR.a).toBe(125);
    expect(PAIR.i).toBe(20);
    expect((PAIR.gamma * 180) / Math.PI).toBeCloseTo(11.31, 2);
    expect(WORM_L).toBeGreaterThanOrEqual(PAIR.b1);
    expect(WHEEL_B).toBeGreaterThanOrEqual(PAIR.b2);
  });
  it('speeds, torques and efficiency by hand', () => {
    expect(D0.n2).toBe(72.5);
    expect(D0.T1).toBeCloseTo((5500 * 60) / (2 * Math.PI * 1450), 6);
    expect(D0.vs).toBeGreaterThan(3.8);
    expect(D0.vs).toBeLessThan(3.95);
    expect(D0.eta).toBeGreaterThan(0.8);
    expect(D0.eta).toBeLessThan(0.88);
    expect(D0.T2).toBeCloseTo(D0.T1 * 20 * D0.eta, 9);
    // The power that does not reach the wheel is heat.
    expect(D0.lossW).toBeCloseTo(5500 * (1 - D0.eta), 9);
  });
  it('the two-start worm runs back, the single-start one locks itself at rest', () => {
    expect(D0.atRest.selfLocking).toBe(false);
    expect(wormDrive({ ...CFG0, z1: 1 }).atRest.selfLocking).toBe(true);
    // Running, even the single-start worm is not self-locking: friction falls with the speed.
    expect(wormDrive({ ...CFG0, z1: 1 }).mesh.selfLocking).toBe(false);
  });
  it('the fan keeps the oil under its limit, still air would not', () => {
    expect(D0.oilOk).toBe(true);
    expect(wormDrive({ ...CFG0, fan: false }).oil).toBeGreaterThan(OIL_MAX);
  });
  it('the bronze and the worm shaft pass their checks with the model’s numbers', () => {
    expect(D0.SH).toBeGreaterThan(1.1);
    expect(D0.Sdelta).toBeGreaterThan(1);
    // More power: more stress, more heat.
    const hot = wormDrive({ ...CFG0, power: 7.5 });
    expect(hot.sigmaH).toBeGreaterThan(D0.sigmaH);
    expect(hot.oil).toBeGreaterThan(D0.oil);
  });
  it('the shafts are contiguous and fit the housing', () => {
    for (const s of [WORM_SHAFT, WHEEL_SHAFT])
      for (let k = 1; k < s.length; k++) if (s[k - 1][1] !== s[k][0]) expect(Math.abs(s[k - 1][1]) === WORM_L / 2 && Math.abs(s[k][0]) === WORM_L / 2).toBe(true);
    expect(PAIR.dae2 / 2 + PAIR.a).toBeLessThan(HOUSING.y1 - HOUSING.wall);
    expect(PAIR.da1 / 2).toBeLessThan(-HOUSING.y0 - HOUSING.wall);
  });
});

describe('worm gearbox: the model', () => {
  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(wormGearbox, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(wormGearbox.lesson!)).toEqual([]);
    const at = (l: 'beginner' | 'intermediate' | 'engineer') => lessonAt(wormGearbox.lesson!, l);
    expect(at('beginner').formulas.length).toBeLessThan(at('intermediate').formulas.length);
    expect(at('intermediate').examples.length).toBeLessThan(at('engineer').examples.length);
    expect(wormGearbox.quiz).toBe(wormGearbox.lesson!.quiz);
  });
});
