import { describe, expect, it } from 'vitest';
import { superbike } from '../src/mechanisms/superbike';
import { bikeForces } from '../src/mechanisms/superbike/forces';
import { G, MASS, MU_TYRE, STOPPIE_G, WHEELIE_F, tractive } from '../src/mechanisms/superbike/physics';
import { setLang } from '../src/i18n';

const forces = superbike.forces!;
const defaults = Object.fromEntries(forces.params.map((p) => [p.id, p.default]));
const W = MASS * G;

describe('superbike: forces panel', () => {
  it('has the situations and the drive, each with its own arrows', () => {
    expect(forces.groups!.map((g) => g.id)).toEqual(['accel', 'drive', 'brake', 'corner']);
    const r = forces.evaluate(defaults, 9500);
    for (const g of forces.groups!) expect(r.arrows.filter((a) => a.group === g.id).length).toBeGreaterThanOrEqual(3);
    for (const a of r.arrows) {
      expect(a.at.every(Number.isFinite)).toBe(true);
      expect(a.magnitude).toBeGreaterThanOrEqual(0);
    }
  });

  it('the wheel loads carry the weight, whatever the acceleration', () => {
    const f = bikeForces(9500, 3, 0.8, 80, 60);
    expect(f.accel.Nf + f.accel.Nr).toBeCloseTo(W, 6);
    expect(f.brake.Nf + f.brake.Nr).toBeCloseTo(W, 6);
    // Accelerating loads the rear wheel, braking the front one.
    expect(f.accel.Nr).toBeGreaterThan(f.brake.Nr);
    expect(f.brake.Nf).toBeGreaterThan(f.accel.Nf);
    // Braking forces add up to m·a.
    expect(f.brake.Bf + f.brake.Br).toBeCloseTo(MASS * 0.8 * G, 6);
  });

  it('in first gear the drive is limited by the wheelie, the front wheel then carries nothing', () => {
    const f = bikeForces(9500, 0, 1, 80, 60);
    expect(tractive(9500, 0)).toBeGreaterThan(WHEELIE_F);
    expect(f.accel.wheelie).toBe(true);
    expect(Math.abs(f.accel.Nf)).toBeLessThan(1);
    // In top gear the engine cannot lift it.
    expect(bikeForces(9500, 5, 1, 80, 60).accel.wheelie).toBe(false);
  });

  it('braking harder than the stoppie limit lifts the rear wheel and stays at the limit', () => {
    const f = bikeForces(0, 2, STOPPIE_G + 0.2, 80, 60);
    expect(f.brake.stoppie).toBe(true);
    expect(f.brake.a).toBeCloseTo(STOPPIE_G * G, 6);
    expect(Math.abs(f.brake.Nr)).toBeLessThan(1);
    expect(f.brake.Br).toBeCloseTo(0, 3);
  });

  it('a turn: m·v²/R and the grip it needs', () => {
    const f = bikeForces(0, 2, 1, 80, 60);
    const v = 80 / 3.6;
    expect(f.corner.Fc).toBeCloseTo((MASS * v * v) / 60, 6);
    expect(f.corner.mu).toBeLessThan(MU_TYRE);
    const r = forces.evaluate({ ...defaults, v: 200, R: 40 }, 0);
    expect(r.warnings.some((w) => w.level === 'error')).toBe(true);
  });

  it('checks: chain, clutch and grip have sensible margins at the defaults', () => {
    const r = forces.evaluate(defaults, 9500);
    expect(r.checks.length).toBe(5);
    for (const c of r.checks) {
      expect(Number.isFinite(c.safety)).toBe(true);
      expect(c.safety).toBeGreaterThan(c.required);
    }
  });

  it('English text has no Cyrillic', () => {
    setLang('en');
    const r = forces.evaluate(defaults, 9500);
    const text = [forces.title, forces.intro, ...forces.params.map((p) => p.label), ...forces.groups!.map((g) => g.label), ...r.values.map((v) => v.label), ...r.checks.map((c) => c.label), ...r.warnings.map((w) => w.text)]
      .map((t) => t.en)
      .concat(r.values.map((v) => v.value), r.checks.map((c) => c.formula), r.arrows.map((a) => a.label))
      .join(' ');
    expect(text).not.toMatch(/[Ѐ-ӿ]/);
    setLang('bg');
  });
});
