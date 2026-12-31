/** Forces on the fighter jet: every situation is in balance, and agrees with the notebook's step-by-step runs. */
import { afterAll, describe, expect, it } from 'vitest';
import { setLang, tr } from '../src/i18n';
import { fighterJet } from '../src/mechanisms/fighter-jet';
import { DRY, N2_MAX, REHEAT } from '../src/mechanisms/fighter-jet/cycle';
import { CG, CG_LANDING, climb, rollOut, runUp, thrustAt, turnAt } from '../src/mechanisms/fighter-jet/forces';
import { LANDING } from '../src/mechanisms/fighter-jet/landing';
import { CL_MAX, INSTALLED, landingRun, rad, takeOff, turning, wingLimit } from '../src/mechanisms/fighter-jet/notebook/aero';
import { NOZZLE } from '../src/mechanisms/fighter-jet/nozzles';
import { PARACHUTE } from '../src/mechanisms/fighter-jet/outside';
import { MAIN_AXLE, WHEELBASE } from '../src/mechanisms/fighter-jet/params';
import { G, MASS, WEIGHT, level } from '../src/mechanisms/fighter-jet/physics';

const forces = fighterJet.forces!;
const defaults = Object.fromEntries(forces.params.map((p) => [p.id, p.default]));
const FULL = thrustAt(N2_MAX, false);
const WET = thrustAt(N2_MAX, true);
afterAll(() => setLang('bg'));

/** What the arrows of a group add up to, N. */
function sum(group: string, inputs = defaults, rpm = N2_MAX): number[] {
  const total = [0, 0, 0];
  for (const a of forces.evaluate(inputs, rpm).arrows.filter((x) => x.group === group)) {
    const len = Math.hypot(...a.dir);
    a.dir.forEach((d, i) => (total[i] += (a.magnitude * d) / len));
  }
  return total;
}

describe('forces on the fighter jet', () => {
  it('thrust from the gas cycle; none before the engine runs by itself', () => {
    expect(FULL).toBeCloseTo(2 * INSTALLED * DRY.thrust, 6);
    expect(WET).toBeCloseTo(2 * INSTALLED * REHEAT.thrust, 6);
    expect(thrustAt(0, false)).toBe(0);
  });

  it('take-off: the wheels carry what the wing does not, the moments about the centre of gravity cancel', () => {
    for (const v of [0, 100, 240])
      for (const F of [0, FULL, WET]) {
        const r = runUp(v, F);
        expect(r.nose + r.main + r.lift).toBeCloseTo(WEIGHT, 6);
        expect(r.nose).toBeGreaterThan(0);
        // Nose up is positive: nose wheels ahead, main wheels behind; thrust below the centre pushes the nose up, friction at the ground down.
        const m = r.nose * (MAIN_AXLE.x + WHEELBASE - CG.x) - r.main * (CG.x - MAIN_AXLE.x) + F * (CG.y - NOZZLE.y) - r.rolling * CG.y;
        expect(m / (WEIGHT * WHEELBASE)).toBeCloseTo(0, 9);
      }
    expect(runUp(0, 0).a).toBe(0);
  });

  it('take-off: the same acceleration as in the notebook’s run', () => {
    const run = takeOff(true);
    const i = Math.floor(run.length / 2);
    const a = (run[i + 1].v - run[i - 1].v) / (run[i + 1].t - run[i - 1].t);
    expect(runUp(run[i].v * 3.6, WET).a).toBeCloseTo(a, 1);
  });

  it('climb: forces along and across the path cancel; with no thrust the jet glides down', () => {
    for (const v of [300, 500, 900])
      for (const F of [0, 40e3, FULL, WET]) {
        const c = climb(v, F);
        expect((F * Math.cos(c.alpha * rad) - c.drag - WEIGHT * Math.sin(c.path * rad) - c.push) / WEIGHT, `${v} ${F}`).toBeCloseTo(0, 4);
        expect((c.lift + F * Math.sin(c.alpha * rad) - WEIGHT * Math.cos(c.path * rad)) / WEIGHT, `${v} ${F}`).toBeCloseTo(0, 4);
        expect(c.cl).toBeLessThan(CL_MAX);
      }
    expect(climb(500, 0).path).toBeLessThan(0);
    // Just the drag of level flight: neither up nor down.
    expect(Math.abs(climb(700, level(700).drag).path)).toBeLessThan(0.5);
    // More thrust than weight and drag: straight up, and still gaining speed.
    expect(climb(300, WET).path).toBeCloseTo(90, 3);
    expect(climb(300, WET).push).toBeGreaterThan(0);
  });

  it('turn: the side force bends the path into the radius; no more lift than the wing has', () => {
    const t = turnAt(700, 3, FULL);
    expect((MASS * (700 / 3.6) ** 2) / t.radius).toBeCloseTo(t.side, 3);
    expect(t.radius).toBeCloseTo(turning(700, 3).radius, 6);
    expect(turnAt(500, 9, FULL).n).toBeCloseTo(wingLimit(500), 9);
  });

  it('landing: wheels and wing carry the weight, moments cancel, deceleration as in the notebook’s run', () => {
    for (const chute of [true, false]) {
      const r = rollOut(180, chute);
      expect(r.nose + r.main + r.lift).toBeCloseTo(LANDING.mass * G, 6);
      const m = r.nose * (MAIN_AXLE.x + WHEELBASE - CG_LANDING) - r.main * (CG_LANDING - MAIN_AXLE.x) - r.brakes * CG.y + r.cloth * (PARACHUTE.y - CG.y);
      expect(m / (r.weight * WHEELBASE)).toBeCloseTo(0, 9);
      const run = landingRun(chute);
      const i = run.findIndex((x) => x.v * 3.6 < 180);
      expect(rollOut(run[i].v * 3.6, chute).a).toBeCloseTo((run[i - 1].v - run[i + 1].v) / (run[i + 1].t - run[i - 1].t), 1);
    }
  });

  it('the arrows drawn add up to nothing in every situation (take-off: but for the wheels’ friction)', () => {
    const extremes = [defaults, { ...defaults, reheat: 1, run: 240, climb: 300, v: 500, n: 9.5, land: 20, chute: 0 }];
    for (const inputs of extremes) {
      for (const g of ['climb', 'turn', 'landing']) for (const f of sum(g, inputs)) expect(Math.abs(f) / WEIGHT, g).toBeLessThan(2e-3);
      const [x, y, z] = sum('takeoff', inputs);
      expect(x).toBeCloseTo(runUp(inputs.run, thrustAt(N2_MAX, inputs.reheat === 1)).rolling, 3);
      expect(Math.abs(y) + Math.abs(z)).toBeLessThan(1);
    }
  });

  it('warns of a stall, of too much load and of too little thrust', () => {
    const at = (o: object, rpm = N2_MAX): string[] => forces.evaluate({ ...defaults, ...o }, rpm).warnings.map((w) => w.level);
    expect(at({})).toEqual(['ok']);
    expect(at({ v: 400, n: 6 })).toContain('error');
    expect(at({ v: 900, n: 9.5 })).toContain('error');
    expect(at({}, 0)).toContain('warn');
    for (const c of forces.evaluate(defaults, N2_MAX).checks) expect(c.safety, c.label.en).toBeGreaterThan(c.required);
  });

  it('in the air the wheels fade, the wings stay', () => {
    for (const id of ['climb', 'turn']) {
      const { focus } = forces.groups!.find((g) => g.id === id)!;
      expect(focus).toContain('wingR');
      for (const w of ['wheelR', 'noseWheels', 'mainLegL', 'noseDoors', 'bayR']) expect(focus).not.toContain(w);
    }
    expect(forces.groups!.map((g) => g.id)).toEqual(['takeoff', 'climb', 'turn', 'landing']);
  });

  it('bad input falls back to the defaults; English has no Cyrillic and no decimal comma', () => {
    setLang('en');
    for (const inputs of <Record<string, number>[]>[{}, { v: NaN, n: Infinity }, { ...defaults, reheat: 1, n: 9.5, v: 300, climb: 300 }])
      for (const rpm of [0, NaN, N2_MAX]) {
        const r = forces.evaluate(inputs, rpm);
        const words = [...r.values.flatMap((v) => [v.label.en, tr(v.value)]), ...r.checks.flatMap((c) => [c.label.en, tr(c.formula), c.unit, c.note?.en ?? '']), ...r.warnings.map((w) => w.text.en), ...r.arrows.map((a) => tr(a.label))];
        for (const w of [...words, ...forces.params.flatMap((p) => [p.label.en, tr(p.format!(p.default)), p.hint?.en ?? ''])]) expect(w).not.toMatch(/[а-я]|\d,\d(?!\d\d)|NaN|Infinity/i);
      }
  });
});
