/**
 * Bearing arrangement (Learn basics → bearings): data checks with English inline everywhere, the lesson checks
 * (every worked problem recomputed), the loads and lives of the model against hand-worked values, the axial chain
 * of the parts, every part builds, and every sheet draws.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { checkMechanism } from '../src/core/quality';
import { checkLesson, lessonAt } from '../src/core/education';
import { GDT_NOTES } from '../src/ui/gdt';
import { createMaterialKit } from '../src/three/materials';
import { bearingUnit } from '../src/mechanisms/bearing-unit';
import * as P from '../src/mechanisms/bearing-unit/params';
import { loadForLife } from '../src/mechanisms/bearing-unit/forces';
import { bearingRows, elementAngles, loadsAt, peakLoad } from '../src/mechanisms/bearing-unit/closeup';
import { P0_FATIGUE, stressModel } from '../src/mechanisms/bearing-unit/stress';
import { mountedOf } from '../src/mechanisms/bearing-unit/mounting';
import { NOMINAL as BORE } from '../src/mechanisms/bearing-unit/measure';
import { failureTorques } from '../src/mechanisms/bearing-unit/overload';
import { fatigueOf } from '../src/mechanisms/bearing-unit/fatigue';
import { EXAGGERATION, cycleAt, growthAt, outerRingOffset, stretchAt } from '../src/mechanisms/bearing-unit/motion';

describe('bearing arrangement', () => {
  it('is registered in the bearings folder', () => {
    expect(getMechanism('bearing-unit')?.category).toBe('bearings');
  });

  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(bearingUnit, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(bearingUnit.lesson!)).toEqual([]);
    const at = (l: 'beginner' | 'intermediate' | 'engineer') => lessonAt(bearingUnit.lesson!, l);
    expect(at('beginner').formulas.length).toBeLessThan(at('intermediate').formulas.length);
    expect(at('intermediate').examples.length).toBeLessThan(at('engineer').examples.length);
    expect(bearingUnit.quiz).toBe(bearingUnit.lesson!.quiz);
  });

  it('works out the loads and the lives of the two bearings', () => {
    const j = P.J0;
    expect(j.T).toBeCloseTo(109.42, 2); // 9549.3 · 11 / 960
    expect(P.PINION_D).toBeCloseTo(68.328, 3); // 3 · 22 / cos 15°
    expect(j.Ft).toBeCloseTo(3202.7, 0);
    expect(j.Fa).toBeCloseTo(j.Ft * Math.tan((15 * Math.PI) / 180), 6);
    // Tangential plane: the overhung load, B carries 1.6 F, A pulls the other way.
    expect(j.RBt).toBeCloseTo((j.Ft * 160) / 100, 6);
    expect(j.RBt - j.RAt).toBeCloseTo(j.Ft, 6);
    // Radial plane: the couple Fa·r takes some load off B.
    expect(j.RBr).toBeCloseTo((j.Fr * 160 - (j.Fa * P.PINION_D) / 2) / 100, 6);
    expect(j.RA).toBeCloseTo(1969.4, 0);
    expect(j.RB).toBeCloseTo(5379.7, 0);
    // Bearing A: Fa/Fr above e, so the axial force counts.
    expect(j.Fa / j.RA).toBeGreaterThan(j.A.e);
    expect(j.A.X).toBe(0.56);
    expect(j.A.P).toBeCloseTo(2663, 0);
    expect(j.A.L10h).toBeGreaterThan(P.LIFE_TARGET);
    expect(j.B.L10h).toBeGreaterThan(P.LIFE_TARGET);
    expect(Math.min(j.A.s0, j.B.s0)).toBeGreaterThan(P.S0_MIN);
    // The lesson of the model: a ball bearing at B does not last.
    const ball = P.analyse({ ...P.DEFAULT_CONFIG, bearingB: 'ball' });
    expect(ball.B.L10h).toBeLessThan(P.LIFE_TARGET / 4);
    expect(j.slopeB).toBeLessThan(P.SLOPE_ADM_ROLLER);
    expect(j.growth).toBeCloseTo(0.0345, 4);
  });

  it('closes the axial chain: ring, bearing A, collar, bearing B, sleeve, pinion, plate', () => {
    const Z = P.Z;
    expect(Z.groove1).toBe(Z.bearingA - P.BEARING_A.B / 2); // the ring right in front of bearing A
    expect(Z.bearingA + P.BEARING_A.B / 2).toBe(Z.collar0); // bearing A against the collar
    expect(Z.bearingB - P.BEARING_B.B / 2).toBe(Z.collar1); // inner ring B against the collar
    expect(Z.bearingB + P.BEARING_B.B / 2).toBe(Z.step5);
    expect(Z.step5 + P.SLEEVE.length).toBe(Z.sleeve1); // the sleeve fills the gap to the pinion
    expect(Z.pinion0).toBe(Z.sleeve1);
    expect(Z.pinion1 - Z.pinion0).toBe(P.PINION.b);
    expect(Z.shaftEnd).toBeLessThan(Z.pinion1); // the end plate clamps the pinion, not the shaft
    expect(Z.bearingB - Z.bearingA).toBe(P.SPAN);
    expect(Z.pinion - Z.bearingB).toBe(P.OVERHANG);
    expect(Z.pinionKey0).toBeGreaterThan(Z.pinion0);
    expect(Z.pinionKey1).toBeLessThan(Z.pinion1);
  });

  it('builds every part into a model of a sensible size', () => {
    const kit = createMaterialKit();
    const all = new THREE.Box3();
    for (const p of bearingUnit.parts) {
      const o = p.build({ materials: kit });
      o.position.set(...p.position);
      const pivot = new THREE.Group();
      const body = bearingUnit.kinematics.bodies.find((b) => b.id === p.body);
      if (body) pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...body.axis));
      pivot.add(o);
      pivot.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(pivot);
      expect(b.isEmpty(), p.id).toBe(false);
      all.union(b);
    }
    const size = all.getSize(new THREE.Vector3());
    expect(size.y).toBeCloseTo(P.HOUSING.axisH + P.HOUSING.R + 10, -1); // base to the top of the grease nipples
    expect(size.z).toBeCloseTo(P.HOUSING.baseW, -1);
  });

  it('the lab rebuilds the arrangement and finds what limits it', () => {
    const lab = bearingUnit.lab!;
    const at = (x: Record<string, number>) => lab.evaluate(x);
    const model = at(lab.presets[0].values);
    expect(model.warnings[0].level).toBe('ok');
    const errorsOf = (x: Record<string, number>) => at(x).warnings.filter((w) => w.level === 'error').map((w) => w.text.en ?? '');
    // A 6208 at B: it does not last, and the shaft cannot grow any more.
    const ballB = at(lab.presets[1].values);
    expect(errorsOf(lab.presets[1].values).some((t) => t.startsWith('Bearing B (6208)'))).toBe(true);
    expect(ballB.warnings.some((w) => w.level === 'warn' && (w.text.en ?? '').includes('both supports locate'))).toBe(true);
    // A longer overhang loads B more; a shorter one less.
    const life = (c: number) => P.analyse({ ...P.DEFAULT_CONFIG, c }).B.L10h;
    expect(life(100)).toBeLessThan(life(60));
    expect(life(40)).toBeGreaterThan(life(60));
    // The rebuilt model: the sleeve fills the gap to the moved pinion, and the bearing at B changes.
    const m = at({ ...lab.presets[0].values, c: 100 }).mechanism!;
    const pinion = m.parts.find((p) => p.id === 'pinion')!;
    expect(pinion.position[2]).toBe(P.Z.bearingB + 100);
    const z = P.zFor(100);
    expect(z.sleeve1).toBe(z.pinion0);
    expect(z.pinion1 - z.pinion0).toBe(P.PINION.b);
    const kit = createMaterialKit();
    const ballParts = at(lab.presets[1].values).mechanism!.parts;
    const outerB = ballParts.find((p) => p.id === 'bearingB')!.build({ materials: kit });
    expect(outerB.getObjectByName('balls')).toBeDefined();
    expect(outerB.getObjectByName('inner')).toBeUndefined();
    expect(ballParts.find((p) => p.id === 'innerB')!.build({ materials: kit }).name).toBe('inner');
  });

  it('shows the forces of the helical teeth and the reactions in both planes', () => {
    const f = bearingUnit.forces!;
    const r = f.evaluate({ power: P.POWER_KW, KA: 1 }, P.RPM);
    expect(r.warnings[0].level).toBe('ok');
    const arrow = (label: string) => r.arrows.find((a) => a.label.startsWith(label))!;
    // The reactions balance the tooth forces in the plane across the shaft.
    const sum = [0, 0];
    for (const a of [arrow('Ft'), arrow('Fr'), arrow('R_A'), arrow('R_B')]) {
      const n = Math.hypot(...a.dir);
      sum[0] += (a.dir[1] / n) * a.magnitude;
      sum[1] += (a.dir[2] / n) * a.magnitude;
    }
    expect(Math.abs(sum[0])).toBeLessThan(1e-6);
    expect(Math.abs(sum[1])).toBeLessThan(1e-6);
    // The limit of the life check is the load that gives exactly the target life.
    expect(P.analyse(P.DEFAULT_CONFIG).A.P).toBeLessThan(loadForLife(P.BEARING_A.C, 'ball', P.RPM));
    const PB = loadForLife(P.BEARING_B.C, 'roller', P.RPM);
    expect(P.LIFE_TARGET * (PB / P.J0.RB) ** (10 / 3)).toBeCloseTo(P.J0.B.L10h, 6);
    // KA 1.75 at the full power: bearing A no longer reaches its life.
    const shock = f.evaluate({ power: P.POWER_KW, KA: 1.75 }, P.RPM);
    expect(shock.warnings.some((w) => w.level === 'error' && (w.text.en ?? '').startsWith('Bearing A'))).toBe(true);
  });

  it('shares the load of each bearing over the rolling elements of its load zone', () => {
    for (const row of bearingRows(P.J0)) {
      for (const angle of [0, 0.7, 2.1]) {
        const q = loadsAt(row, angle);
        const t = elementAngles(row, angle);
        // The element loads add up to the radial load along the load line, and nothing across it.
        const along = q.reduce((s, x, i) => s + x * Math.cos(t[i] - row.loadAngle), 0);
        const across = q.reduce((s, x, i) => s + x * Math.sin(t[i] - row.loadAngle), 0);
        expect(along).toBeCloseTo(row.Fr, 6);
        expect(Math.abs(across)).toBeLessThan(row.Fr * 0.02);
        expect(Math.max(...q)).toBeLessThanOrEqual(peakLoad(row) * 1.0001);
      }
    }
    const [A, B] = bearingRows(P.J0);
    // Bearing B is pushed by the shaft towards the tooth forces (+y, +z), bearing A the other way.
    expect(Math.cos(B.loadAngle)).toBeGreaterThan(0);
    expect(Math.sin(B.loadAngle)).toBeGreaterThan(0);
    expect(Math.sin(A.loadAngle)).toBeLessThan(0);
    // Fourteen rollers spread the larger load: the most loaded roller of B carries less than 2 × the top ball of A.
    expect(peakLoad(B) / peakLoad(A)).toBeLessThan(2);
  });

  it('finds the critical section behind bearing B and the Hertz pressure in the bearings', () => {
    const m = stressModel(P.J0, P.POWER_KW, 1);
    // The moment is largest over bearing B and nothing at bearing A or beyond the pinion.
    expect(m.moment(P.SPAN) / 1000).toBeCloseTo(P.J0.MB, 6);
    expect(m.moment(0)).toBe(0);
    expect(m.moment(P.Z.pinion1 + 1)).toBe(0);
    expect(m.moment(P.SPAN / 2)).toBeCloseTo(m.moment(P.SPAN) / 2, 6);
    // The thinner step ø40/ø35 just behind B is the most loaded place of the shaft.
    expect(m.stepAt).toBeGreaterThan(P.Z.step5 - 2);
    expect(m.stepAt).toBeLessThan(P.Z.step5 + 2);
    expect(m.stepPeak).toBe(m.shaftPeak);
    // Rollers on a line carry the larger reaction at a lower pressure than the balls of A; a 6208 at B would not.
    const [A, B] = m.bearings;
    expect(B.Q).toBeGreaterThan(A.Q);
    expect(B.inner).toBeLessThan(P0_FATIGUE);
    expect(A.inner).toBeGreaterThan(P0_FATIGUE);
    const ball = stressModel(P.analyse({ ...P.DEFAULT_CONFIG, bearingB: 'ball' }), P.POWER_KW, 1).bearings[1];
    expect(ball.inner).toBeGreaterThan(2 * B.inner);
    // The inner raceway is more curved: it is pressed harder than the outer one.
    for (const b of m.bearings) expect(b.inner).toBeGreaterThan(b.outer);
    const r = bearingUnit.stress!.evaluate({ power: P.POWER_KW, KA: 1 }, P.RPM, {});
    expect(r.warnings[0].level).toBe('ok');
    expect(r.fields.map((f) => f.partId)).toEqual(['shaft', 'bearingA', 'bearingB', 'innerB', 'pinionKey', 'couplingKey']);
    // KA = 2: the step goes over the allowed stress, the raceways still hold.
    const shock = bearingUnit.stress!.evaluate({ power: P.POWER_KW, KA: 2 }, P.RPM, {});
    expect(shock.warnings.filter((w) => w.level === 'error').map((w) => (w.text.en ?? '').split(':')[0])).toEqual(['The shaft at its steps']);
  });

  it('shows the mistakes of fitting the bearings', () => {
    const d = bearingUnit.mounting!;
    const levels = d.presets.map((p) => d.evaluate(p.values, P.RPM).warnings.map((w) => w.level));
    expect(levels).toEqual([['ok'], ['warn'], ['error'], ['error'], ['error'], ['warn'], ['error']]);
    // The roller bearing at B takes 1 mrad; a 6208 there forgives the same bore error.
    const roller = mountedOf(P.J0, 0.1, 1, 1);
    expect(roller.slopeB).toBeGreaterThan(P.SLOPE_ADM_ROLLER);
    const ballJ = P.analyse({ ...P.DEFAULT_CONFIG, bearingB: 'ball' });
    expect(mountedOf(ballJ, 0.1, 1, 1).slopeB).toBeLessThan(ballJ.slopeAllowB);
    // k5 holds the ring with a few kN; g6 not at all; pressing through the balls puts p0 near the static limit.
    const k5 = mountedOf(P.J0, 0, 1, 1);
    expect(k5.press).toBeGreaterThan(2000);
    expect(k5.pressMin).toBeLessThan(P.J0.Fa);
    expect(mountedOf(P.J0, 0, 2, 1).press).toBe(0);
    const pushed = mountedOf(P.J0, 0, 3, 1);
    expect(pushed.pBlow).toBeGreaterThan(4200);
    // The poses tilt the shaft about bearing A and slide it by the gap towards cover A.
    const r = d.evaluate({ e: 0, fit: 1, location: 2 }, P.RPM);
    expect(r.poses.shaft.origin[0]).toBeLessThan(0);
    expect(r.poses.pinion).toEqual(r.poses.shaft);
  });

  it('measures the housing bore ø80 H7 with an inside micrometer', () => {
    const def = bearingUnit.measure!;
    expect(def.inside).toBe(true);
    expect(def.spec).toEqual({ nominal: BORE, es: 0.03, ei: 0 });
    let seed = 7;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let k = 0; k < 30; k++) {
      const batch = def.samples(5, rng);
      // The first one is the housing of the model; every batch has all three verdicts and the nominal size as a good one.
      expect(batch[0]).toMatchObject({ actual: 80.01, verdict: 'ok' });
      expect(new Set(batch.map((b) => b.verdict))).toEqual(new Set(['ok', 'small', 'large']));
      expect(batch.slice(1).some((b) => b.actual === BORE && b.verdict === 'ok')).toBe(true);
      for (const b of batch) {
        const um = Math.round(b.actual * 1000) - BORE * 1000;
        expect(b.verdict).toBe(um < 0 ? 'small' : um > 30 ? 'large' : 'ok');
        expect(Math.abs(b.actual * 100 - Math.round(b.actual * 100))).toBeLessThan(1e-9);
      }
    }
  });

  it('overloads in the right order: the keys first, a 6208 at B or a long overhang move the bearings ahead', () => {
    const f = failureTorques(P.J0);
    const order = (x: ReturnType<typeof failureTorques>) =>
      (['keys', 'keyways', 'bearingA', 'bearingB', 'stepYield', 'endYield', 'tooth'] as const).slice().sort((a, b) => x[a] - x[b]);
    expect(order(f)).toEqual(['keys', 'keyways', 'stepYield', 'bearingA', 'bearingB', 'endYield', 'tooth']);
    expect(f.keys / P.J0.T).toBeGreaterThan(5);
    // Bearing B dents exactly when its radial load reaches C0.
    const k = f.bearingB / P.J0.T;
    expect(k * P.J0.RB).toBeCloseTo(P.BEARING_B.C0, 6);
    expect(order(failureTorques(P.analyse({ ...P.DEFAULT_CONFIG, bearingB: 'ball' })))[0]).toBe('bearingB');
    expect(order(failureTorques(P.analyse({ ...P.DEFAULT_CONFIG, c: 100 })))[0]).toBe('bearingA');
    const study = bearingUnit.overload!;
    const r = study.evaluate({ load: f.keys * 1.01 }, 0);
    expect(r.marks?.some((m) => m.partId === 'pinionKey')).toBe(true);
  });

  it('tires the bearings with no endurance limit and the shaft step only far past the model', () => {
    const model = fatigueOf(P.J0, P.POWER_KW, 90);
    expect(model.bearings.map((b) => Math.round(b.L10h / 100) * 100)).toEqual([31500, 60000]);
    expect(model.bearings.every((b) => b.S > 1)).toBe(true);
    expect(model.step.N).toBe(Infinity);
    expect(model.step.S).toBeGreaterThan(3);
    // 99 % reliability: a1 = 0.25 brings both bearings below the 20 000 h target.
    const sure = fatigueOf(P.J0, P.POWER_KW, 99);
    expect(sure.a1).toBeCloseTo(0.25, 2);
    expect(sure.bearings.every((b) => b.S < 1 && b.Ln < P.LIFE_TARGET)).toBe(true);
    // Twice the power: the life falls with the cube of the load, the shaft still lasts for ever.
    const twice = fatigueOf(P.J0, 2 * P.POWER_KW, 90);
    expect(twice.bearings[0].L10h / model.bearings[0].L10h).toBeCloseTo(1 / 8, 1);
    expect(twice.step.N).toBe(Infinity);
    // Five times the power breaks the step.
    expect(Number.isFinite(fatigueOf(P.J0, 5 * P.POWER_KW, 90).step.N)).toBe(true);
    const levels = bearingUnit.fatigue!.presets!.map((p) => bearingUnit.fatigue!.evaluate(p.values, 0).warnings[0].level);
    expect(levels).toEqual(['ok', 'error', 'error', 'error']);
  });

  it('grows the shaft from bearing A while the outer ring of the NU 208 stays in the housing', () => {
    expect(cycleAt(0)).toEqual({ speed: 0, dT: 0 });
    expect(cycleAt(10).dT).toBe(P.DELTA_T);
    expect(growthAt(P.DELTA_T)).toBeCloseTo(P.J0.growth, 9);
    const k = stretchAt(10);
    expect((k - 1) * P.SPAN).toBeCloseTo(P.J0.growth * EXAGGERATION, 9);
    // The counter-offset keeps the outer ring at SPAN in the stretched rig.
    expect(k * (P.SPAN + outerRingOffset(k))).toBeCloseTo(P.SPAN, 9);
    expect(outerRingOffset(stretchAt(0))).toBe(0);
    // The true growth stays far inside the axial play of the roller bearing.
    expect(P.J0.growth).toBeLessThan(P.BEARING_B.axialPlay / 10);
    expect(bearingUnit.motions?.map((m) => m.id)).toEqual(['work']);
  });

  it('draws every sheet', () => {
    for (const d of bearingUnit.drawings) expect(d.render()).toContain('<svg');
  });
});
