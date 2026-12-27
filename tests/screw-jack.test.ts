import { describe, expect, it } from 'vitest';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { checkMechanism } from '../src/core/quality';
import { checkLesson, lessonAt } from '../src/core/education';
import { GDT_NOTES } from '../src/ui/gdt';
import { screwJack as screwJackModel } from '../src/mechanisms/screw-jack';
import { BODY, CAP, CFG0, D0, LIFT, LIFT_STOP, NUT, NUT_Z, SCREW, STOP, THREAD, Y, screwJack } from '../src/mechanisms/screw-jack/params';

describe('screw jack: the design', () => {
  it('the thread of the brief: Tr 32 × 6, eleven threads in a 66 mm nut', () => {
    expect(THREAD.d2).toBe(29);
    expect(THREAD.d3).toBe(25);
    expect(NUT.y1 - NUT.y0).toBe(66);
    expect(NUT_Z).toBe(11);
    expect(D0.zNeeded).toBeLessThanOrEqual(NUT_Z);
    expect(D0.pNut).toBeLessThanOrEqual(10);
  });
  it('the torques and the hand force by hand', () => {
    // Thread: 30 kN · 14.5 mm · tan(3.77° + 5.91°).
    expect(D0.thread.raise).toBeCloseTo(30 * 14.5 * Math.tan(((3.7679 + 5.9112) * Math.PI) / 180), 1);
    // Collar: μ · F · r, the ring ø40 / ø22.5.
    expect(D0.Tcollar).toBeCloseTo((0.12 * 30000 * (40 ** 3 - 22.5 ** 3)) / (3 * (40 ** 2 - 22.5 ** 2)) / 1000, 6);
    expect(D0.Traise).toBeCloseTo(D0.thread.raise + D0.Tcollar, 9);
    expect(D0.hand).toBeGreaterThan(230);
    expect(D0.handOk).toBe(true);
    // The efficiency of the whole jack is under the 39 % of the thread alone.
    expect(D0.eta).toBeCloseTo(0.217, 2);
    expect(D0.eta).toBeLessThan(D0.eff.eta);
    expect(D0.turns).toBe(25);
  });
  it('the single-start thread locks itself, two starts do not', () => {
    expect(D0.selfLocking).toBe(true);
    expect(D0.thread.lower).toBeGreaterThan(0);
    const two = screwJack({ ...CFG0, starts: 2 });
    expect(two.selfLocking).toBe(false);
    expect(two.thread.lower).toBeLessThan(0);
    // The collar friction still holds it – until the cap is greased or sits on a bearing.
    expect(two.Tlower).toBeGreaterThan(0);
    expect(screwJack({ ...CFG0, starts: 2, collar: 'bearing' }).Tlower).toBeLessThan(0);
  });
  it('a thrust bearing under the cap nearly halves the hand force', () => {
    const b = screwJack({ ...CFG0, collar: 'bearing' });
    expect(b.Tcollar).toBeLessThan(2);
    expect(b.hand / D0.hand).toBeLessThan(0.6);
  });
  it('the screw is strong enough and does not buckle at full lift', () => {
    expect(D0.S).toBeGreaterThan(3);
    expect(D0.column.mode).toBe('tetmajer');
    expect(D0.Sk).toBeGreaterThan(3.5);
    expect(D0.Slever).toBeGreaterThan(1.5);
    // Higher up the column is longer: less safety.
    expect(screwJack({ ...CFG0, lift: 0 }).Sk).toBeGreaterThan(D0.Sk);
  });
  it('the parts fit: the travel, the bores and the stop', () => {
    expect(LIFT_STOP).toBeGreaterThan(LIFT);
    // At full lift the whole nut still holds thread.
    expect(Y.screwFoot + LIFT).toBeLessThan(NUT.y0);
    expect(Y.head0).toBeGreaterThan(NUT.y1);
    // The stop washer passes the bore of the body but not the nut.
    expect(STOP.r).toBeLessThan(BODY.boreR);
    expect(STOP.r).toBeGreaterThan(THREAD.D1 / 2);
    expect(CAP.boreR).toBeGreaterThan(SCREW.spigotR);
    expect(NUT.r).toBeLessThan(BODY.coneR1);
  });
});

describe('screw jack: the model', () => {
  it('is registered in the bolts and threads folder', () => {
    expect(getMechanism('screw-jack')?.category).toBe('fasteners');
  });

  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(screwJackModel, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(screwJackModel.lesson!)).toEqual([]);
    const at = (l: 'beginner' | 'intermediate' | 'engineer') => lessonAt(screwJackModel.lesson!, l);
    expect(at('beginner').formulas.length).toBeLessThan(at('intermediate').formulas.length);
    expect(at('intermediate').examples.length).toBeLessThan(at('engineer').examples.length);
    expect(screwJackModel.quiz).toBe(screwJackModel.lesson!.quiz);
  });

  it('the examples use the numbers of the design', () => {
    const ex = (id: string) => screwJackModel.lesson!.examples.find((e) => e.id === id)!;
    expect(ex('lead-model').answer.value).toBeCloseTo(D0.phi, 2);
    expect(ex('hand-model').answer.value).toBeCloseTo(D0.hand, 0);
    expect(ex('thread-model').answer.value).toBeCloseTo(D0.thread.raise, 1);
    expect(ex('collar-model').answer.value).toBeCloseTo(D0.Tcollar, 1);
    expect(ex('nut-model').answer.value).toBeCloseTo(D0.pNut, 2);
    expect(ex('eta-model').answer.value).toBeCloseTo(D0.eff.eta, 3);
    expect(ex('stress-model').answer.value).toBeCloseTo(D0.sigmaV, 1);
    expect(ex('buckling-model').answer.value).toBeCloseTo(D0.column.sigmaK, 0);
  });
});
