/** The notebook of the fighter jet: its physics against tables, hand calculations and the laws it speaks of, its pages and quiz. */
import { describe, expect, it } from 'vitest';
import { DRY, REHEAT } from '../src/mechanisms/fighter-jet/cycle';
import { LANDING } from '../src/mechanisms/fighter-jet/landing';
import {
  BEST_GLIDE,
  CL_FLAPS,
  CL_MAX,
  CORNER,
  MARGIN,
  N_MAX,
  SOUND,
  STALL,
  SWEEP,
  V_LIFT_OFF,
  angleFor,
  caught,
  downwash,
  dragParts,
  gust,
  landingRun,
  lift,
  machAngle,
  stallSpeed,
  takeOff,
  turning,
  wingLimit,
} from '../src/mechanisms/fighter-jet/notebook/aero';
import {
  AIR_BURNT,
  AIR_EXACT,
  BLADE_G,
  EXIT,
  HPR,
  METAL,
  STAGES,
  STAGE_RATIO,
  areaRatio,
  celsius,
  machFor,
  normalShock,
  pressureLeft,
  ram,
  rampShock,
  rampsAt,
  recovery,
  surgeRatio,
  throatOf,
  useful,
  workingPoint,
} from '../src/mechanisms/fighter-jet/notebook/gas';
import { SERVO } from '../src/mechanisms/fighter-jet/notebook/oil';
import { G, MASS, WEIGHT, level } from '../src/mechanisms/fighter-jet/physics';
import { quiz } from '../src/mechanisms/fighter-jet/quiz';
import { theory } from '../src/mechanisms/fighter-jet/theory';

const last = <T>(a: T[]): T => a[a.length - 1];

describe('flight in the notebook', () => {
  it('air pushed down each second carries the weight at any speed', () => {
    for (const v of [300, 500, 900]) expect(caught(v) * downwash(v)).toBeCloseTo(WEIGHT, 3);
  });
  it('lift grows up to the stall and falls after it; the angle for a lift gives that lift back', () => {
    for (let a = 1; a <= STALL.vortices; a++) expect(lift(a)).toBeGreaterThan(lift(a - 1));
    expect(lift(STALL.vortices + 6)).toBeLessThan(CL_MAX);
    expect(lift(STALL.plain, false)).toBeLessThan(CL_MAX);
    for (const v of [300, 700]) expect(lift(angleFor(level(v).cl))).toBeCloseTo(level(v).cl, 4);
  });
  it('at the stalling speed the wing gives just its most; flaps make it slower', () => {
    expect(level(stallSpeed()).cl).toBeCloseTo(CL_MAX, 6);
    expect(stallSpeed(MASS, CL_FLAPS)).toBeLessThan(stallSpeed());
  });
  it('drag is least where its two parts are equal, and there the glide is best', () => {
    let best = 200;
    for (let v = 200; v < 900; v++) if (dragParts(v).sum < dragParts(best).sum) best = v;
    const d = dragParts(best);
    expect(d.shape / d.vortices).toBeCloseTo(1, 1);
    expect(WEIGHT / d.sum).toBeCloseTo(BEST_GLIDE, 1);
  });
  it('a gust dies out with the centre of gravity ahead and grows with it behind', () => {
    expect(gust(0, MARGIN)).toBeCloseTo(3, 9);
    expect(Math.abs(gust(8, MARGIN))).toBeLessThan(0.1);
    expect(gust(2, -MARGIN)).toBeGreaterThan(3);
  });
  it('turn: twice the weight at 60° of bank; n = 9 first at the corner speed', () => {
    expect(turning(700, 2).bank).toBeCloseTo(60, 6);
    const { radius } = turning(700, 5);
    expect(radius).toBeCloseTo((700 / 3.6) ** 2 / (G * Math.sqrt(24)), 6);
    expect(wingLimit(CORNER)).toBeCloseTo(N_MAX, 6);
  });
  it('take-off: ends at the lift-off speed, shorter with the afterburners, longer than with no drag at all', () => {
    const [wet, dry] = [last(takeOff(true)), last(takeOff(false))];
    expect(wet.v * 3.6).toBeCloseTo(V_LIFT_OFF, 0);
    expect(wet.x).toBeLessThan(dry.x);
    expect(wet.x).toBeGreaterThan((MASS * wet.v ** 2) / (4 * REHEAT.thrust));
    expect(dry.x).toBeGreaterThan((MASS * dry.v ** 2) / (4 * DRY.thrust));
  });
  it('landing: air, parachute and brakes take the whole energy of the motion; the parachute shortens the run', () => {
    const energy = (0.5 * LANDING.mass * (LANDING.speed / 3.6) ** 2) / 1e6;
    for (const chute of [true, false]) {
      const e = last(landingRun(chute));
      expect((e.air + e.chute + e.brakes) / energy).toBeCloseTo(1, 2);
    }
    expect(last(landingRun(true)).x).toBeLessThan(last(landingRun(false)).x);
    expect(last(landingRun(false)).chute).toBe(0);
  });
  it('speed of sound and the Mach cone as in the tables', () => {
    expect(SOUND.low).toBeCloseTo(340.3, 0);
    expect(SOUND.high).toBeCloseTo(295.1, 0);
    expect(machAngle(2)).toBeCloseTo(30, 6);
    expect(SWEEP).toBeCloseTo(42, 0);
  });
});

describe('fast gas in the notebook', () => {
  it('shocks as in the tables for air', () => {
    const s = normalShock(2);
    expect(s.p).toBeCloseTo(4.5, 6);
    expect(s.t).toBeCloseTo(1.6875, 4);
    expect(s.m2).toBeCloseTo(0.5774, 4);
    expect(s.total).toBeCloseTo(0.7209, 4);
    expect(ram(2)).toBeCloseTo(7.824, 3);
    const r = rampShock(2, 10)!;
    expect(r.angle).toBeCloseTo(39.3, 1);
    expect(r.m2).toBeCloseTo(1.64, 2);
    // Too steep a ramp: the shock stands off.
    expect(rampShock(1.5, 20)).toBeNull();
  });
  it('ramps keep more of the pressure than one shock, up to M 2.1', () => {
    for (let m = 1.3; m < 2.11; m += 0.1) expect(recovery(m, rampsAt(m)), `M ${m.toFixed(1)}`).toBeGreaterThan(recovery(m, []));
    expect(recovery(0.8, [])).toBe(1);
  });
  it('nozzle: narrowest at the speed of sound, as in the tables, and back from the area to the Mach number', () => {
    expect(areaRatio(1)).toBeCloseTo(1, 9);
    expect(areaRatio(2, 1.4)).toBeCloseTo(1.6875, 4);
    expect(pressureLeft(1, 1.4)).toBeCloseTo(0.5283, 4);
    for (const m of [0.3, 0.7, 1.3, 1.9]) expect(machFor(areaRatio(m), m > 1)).toBeCloseTo(m, 5);
    for (const [e, st] of [[EXIT.dry, DRY], [EXIT.reheat, REHEAT]] as const) expect(st.st['7'].p * pressureLeft(e)).toBeCloseTo(101325, 0);
    expect(throatOf(REHEAT.throat)).toBeGreaterThan(throatOf(DRY.throat));
  });
  it('compressor: the stages multiply; the working line stays under the surge line', () => {
    expect(STAGE_RATIO ** STAGES).toBeCloseTo(HPR, 9);
    for (const n2 of [12500, 13500, 14500, 15500]) {
      const w = workingPoint(n2);
      expect(surgeRatio(w.flow), `${n2}`).toBeGreaterThan(w.ratio * 1.1);
    }
  });
  it('fuel, blades and the use of the jet', () => {
    expect(AIR_BURNT).toBeGreaterThan(AIR_EXACT);
    expect(celsius(DRY.st['4'].t)).toBeGreaterThan(METAL.melts);
    expect(METAL.hot).toBeGreaterThan(celsius(DRY.st['3'].t));
    expect(BLADE_G).toBeCloseTo((((15500 * Math.PI) / 30) ** 2 * 0.2515) / G, -3);
    expect(useful(250, 250)).toBe(1);
    expect(useful(DRY.jet, 250)).toBeGreaterThan(useful(REHEAT.jet, 250));
  });
  it('hydraulic cylinder: pressure times the ring round the rod', () => {
    expect(SERVO.area * 100).toBeCloseTo((Math.PI / 4) * (SERVO.piston ** 2 - SERVO.rod ** 2), 6);
    expect(SERVO.force * 1000).toBeCloseTo(SERVO.pressure * SERVO.area * 100, 6);
  });
});

describe('pages and quiz', () => {
  it('24 pages with their own names, 3–5 sentences and a numbered figure', () => {
    expect(theory).toHaveLength(24);
    expect(new Set(theory.map((p) => p.id)).size).toBe(24);
    theory.forEach((p, i) => {
      expect(p.sentences.length, p.id).toBeGreaterThanOrEqual(3);
      expect(p.sentences.length, p.id).toBeLessThanOrEqual(5);
      expect(p.annotations!.caption!.bg).toMatch(new RegExp(`^фиг\\. ${i + 1} – `));
      expect(p.annotations!.caption!.en).toMatch(new RegExp(`^fig\\. ${i + 1} – `));
    });
  });
  it('no failed number in any text, a decimal comma in Bulgarian, no Bulgarian in English or in the formulas', () => {
    for (const p of theory) {
      const texts = [p.title, ...p.sentences, ...Object.values(p.annotations!)];
      for (const s of texts) {
        expect(`${s.bg} ${s.en}`, p.id).not.toMatch(/NaN|undefined|Infinity/);
        expect(s.bg, p.id).not.toMatch(/\d\.\d/);
        expect(s.en, p.id).not.toMatch(/[а-я]/i);
        for (const mark of ['==', '__', '**']) expect(s.bg.split(mark).length % 2, s.bg).toBe(1);
      }
      expect(p.formula, p.id).not.toMatch(/[а-я]/i);
    }
  });
  it('formulas fit the box on a phone: about 28 characters a line', () => {
    for (const p of theory) for (const row of p.formula.split('<br>')) expect(row.replace(/<[^>]+>/g, '').length, row).toBeLessThanOrEqual(29);
  });
  it('quiz: at least 12 questions, options all different, an explanation to each, both languages', () => {
    expect(quiz.length).toBeGreaterThanOrEqual(12);
    for (const q of quiz) {
      expect(new Set(q.options.map((o) => o.bg)).size, q.q.bg).toBe(q.options.length);
      expect(new Set(q.options.map((o) => o.en)).size, q.q.en).toBe(q.options.length);
      for (const s of [q.q, q.explain, ...q.options]) {
        expect(`${s.bg} ${s.en}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(s.bg).not.toMatch(/\d\.\d/);
        expect(s.en).not.toMatch(/[а-я]/i);
        // Written once for both languages: no number may keep the comma of the other one.
        expect(s.en).not.toMatch(/\d,\d/);
      }
    }
  });
});
