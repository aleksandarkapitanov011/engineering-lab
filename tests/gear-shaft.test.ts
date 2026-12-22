/**
 * Shaft on two bearings (Learn basics → shafts): data checks with English inline everywhere, the lesson checks
 * (every worked problem recomputed), the numbers of the model against hand-worked values, the axial chain of the
 * parts, every part builds, and every sheet draws.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { checkMechanism } from '../src/core/quality';
import { checkLesson, lessonAt } from '../src/core/education';
import { GDT_NOTES } from '../src/ui/gdt';
import { createMaterialKit } from '../src/three/materials';
import { gearShaft } from '../src/mechanisms/gear-shaft';
import * as P from '../src/mechanisms/gear-shaft/params';
import { loadOf } from '../src/mechanisms/gear-shaft/forces';
import { elasticLine } from '../src/mechanisms/gear-shaft/closeup';
import { stressModel } from '../src/mechanisms/gear-shaft/stress';
import { failureTorques } from '../src/mechanisms/gear-shaft/overload';
import { seatFatigue } from '../src/mechanisms/gear-shaft/fatigue';
import { cycleAt as motionCycle, growthAt } from '../src/mechanisms/gear-shaft/motion';

describe('shaft on two bearings', () => {
  it('is registered in the shafts folder', () => {
    expect(getMechanism('gear-shaft')?.category).toBe('shafts');
  });

  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(gearShaft, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(gearShaft.lesson!)).toEqual([]);
    const at = (l: 'beginner' | 'intermediate' | 'engineer') => lessonAt(gearShaft.lesson!, l);
    expect(at('beginner').formulas.length).toBeLessThan(at('intermediate').formulas.length);
    expect(at('intermediate').examples.length).toBeLessThan(at('engineer').examples.length);
    expect(gearShaft.quiz).toBe(gearShaft.lesson!.quiz);
  });

  it('works out the loads and the checks of the shaft', () => {
    expect(P.TORQUE).toBeCloseTo(99.47, 2); // 9549.3 · 7.5 / 720
    expect(P.GEAR_D).toBe(81);
    expect(P.TOOTH.Ft).toBeCloseTo(2456.1, 1); // 2 · 99 472 / 81
    expect(P.F).toBeCloseTo(2613.7, 1); // √(Ft² + (Ft · tan 20°)²)
    expect(P.BEAM.RA).toBeCloseTo((P.F * 80) / 120, 6);
    expect(P.BEAM.RA + P.BEAM.RB).toBeCloseTo(P.F, 6);
    expect(P.BEAM.Mmax).toBeCloseTo(69.70, 2); // 2613.7 · 40 · 80 / 120 N·mm
    expect(P.SIGMA_V).toBeCloseTo(17.64, 2);
    expect(P.D_MIN).toBeCloseTo(26.6, 1);
    expect(P.D_MIN).toBeLessThan(P.DIA.seat); // strength does not decide the diameter
    expect(P.DEFLECTION).toBeLessThan(P.DEFLECTION_ADM);
    expect(P.N_CRIT).toBeGreaterThan(10 * P.RPM);
    expect(P.COUPLING_KEY).toMatchObject({ b: 8, h: 7, t1: 4, L: 32 });
    expect(P.GEAR_KEY).toMatchObject({ b: 12, h: 8, t1: 5, L: 24 });
    expect(Math.max(P.COUPLING_KEY_P, P.GEAR_KEY_P)).toBeLessThan(100);
  });

  it('closes the axial chain: collar, gear, sleeve, bearing B, ring', () => {
    const Z = P.Z;
    expect(Z.bearingA + P.BEARING.B / 2).toBe(Z.collar0); // bearing A against the collar
    expect(Z.gear0).toBe(Z.collar1); // the gear against the other face
    expect(Z.gear1 - Z.gear0).toBe(P.GEAR.b);
    expect(Z.gear1 + P.SLEEVE.length).toBe(Z.step4); // the sleeve fills the gap to bearing B
    expect(Z.bearingB - P.BEARING.B / 2).toBe(Z.step4);
    expect(Z.bearingB + P.BEARING.B / 2).toBe(Z.groove0); // the ring right behind bearing B
    expect(Z.gearKey0).toBeGreaterThan(Z.gear0);
    expect(Z.gearKey1).toBeLessThan(Z.gear1);
    expect(Z.couplingKey0).toBeGreaterThan(Z.shaftStart);
    expect(Z.couplingKey1).toBeLessThan(Z.step1);
    // The gear clears the pedestals.
    expect(Z.gear0).toBeGreaterThan(Z.bearingA + P.PEDESTAL.width / 2);
    expect(Z.gear1).toBeLessThan(Z.bearingB - P.PEDESTAL.width / 2);
    expect((P.GEAR_D + 2 * P.GEAR.m) / 2).toBeLessThan(P.PEDESTAL.axisH);
  });

  it('builds every part into a model of a sensible size', () => {
    const kit = createMaterialKit();
    const all = new THREE.Box3();
    for (const p of gearShaft.parts) {
      const o = p.build({ materials: kit });
      o.position.set(...p.position);
      const pivot = new THREE.Group();
      const body = gearShaft.kinematics.bodies.find((b) => b.id === p.body);
      if (body) pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...body.axis));
      pivot.add(o);
      pivot.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(pivot);
      expect(b.isEmpty(), p.id).toBe(false);
      all.union(b);
    }
    const size = all.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(P.Z.bearingB + P.PEDESTAL.width / 2 - P.Z.shaftStart, -1); // the shaft end to pedestal B
    expect(size.y).toBeCloseTo(P.PEDESTAL.axisH + P.PEDESTAL.R, -1); // base to the top of the caps
    expect(size.z).toBeCloseTo(P.PEDESTAL.baseW, -1);
  });

  it('draws every sheet', () => {
    for (const d of gearShaft.drawings) expect(d.render()).toContain('<svg');
  });

  it('the lab rebuilds the shaft and finds what limits it', () => {
    const lab = gearShaft.lab!;
    const at = (x: Record<string, number>) => lab.evaluate(x);
    const model = at(lab.presets[0].values);
    expect(model.warnings[0].level).toBe('ok');
    // The configured model is the model: the same numbers as the fixed ones.
    const j = P.analyse(P.DEFAULT_CONFIG);
    expect(j.T).toBeCloseTo(P.TORQUE, 9);
    expect(j.Mmax).toBeCloseTo(P.BEAM.Mmax, 9);
    expect(j.y).toBeCloseTo(P.DEFLECTION, 12);
    expect(j.safety).toBeCloseTo(P.SAFETY, 9);
    // Twice the power: the coupling end and the keys give way long before the bending at the gear.
    const double = at({ ...lab.presets[0].values, power: 15 });
    const errors = double.warnings.filter((w) => w.level === 'error').map((w) => w.text.en ?? '');
    expect(errors.some((t) => t.includes('ø30'))).toBe(true);
    expect(errors.some((t) => t.includes('gear key'))).toBe(true);
    expect(errors.some((t) => t.includes('σv'))).toBe(false);
    // The middle of the span bends most; a gear near a bearing least.
    const M = (a: number) => P.analyse({ ...P.DEFAULT_CONFIG, a }).Mmax;
    expect(M(60)).toBeGreaterThan(M(40));
    expect(M(30)).toBeLessThan(M(40));
    // A thinner seat: the gear key and its keyway get smaller, the sleeve follows the seat.
    const thin = P.analyse({ ...P.DEFAULT_CONFIG, d: 35 });
    expect(thin.g.gearKey.b).toBe(10);
    expect(thin.g.sleeve.d).toBeCloseTo(35.2, 9);
    for (const x of lab.presets) expect(at(x.values).mechanism.parts.find((q) => q.id === 'gear')?.position?.[2]).toBe(x.values.a);
  });

  it('the forces balance: the bearings carry the tooth force, the bending matches the beam', () => {
    const j = P.analyse(P.DEFAULT_CONFIG);
    const s = loadOf(j, P.POWER_KW, 1);
    expect(s.RA + s.RB).toBeCloseTo(s.F, 6);
    expect(s.M).toBeCloseTo(P.BEAM.Mmax, 6);
    expect((s.Ft * P.GEAR_D) / 2 / 1000).toBeCloseTo(s.T, 6); // the gear passes on the torque
    const r = gearShaft.forces!.evaluate({ power: P.POWER_KW, KA: 1 }, 0);
    expect(r.warnings[0].level).toBe('ok');
    // The reactions point against the tooth force.
    const ft = r.arrows.find((a) => a.label.startsWith('Ft'))!;
    const ra = r.arrows.find((a) => a.label.startsWith('R_A'))!;
    expect(ft.dir[1]).toBeLessThan(0);
    expect(ra.dir[1]).toBeGreaterThan(0);
    expect(gearShaft.forces!.evaluate({ power: 15, KA: 1 }, 0).warnings.every((w) => w.level === 'error')).toBe(true);
  });

  it('draws the elastic line: zero in the bearings, the sag under the gear, towards the tooth force', () => {
    const j = P.analyse(P.DEFAULT_CONFIG);
    const e = elasticLine(j);
    expect(e.y(0)).toBeCloseTo(0, 12);
    expect(e.y(P.SPAN)).toBeCloseTo(0, 12);
    expect(e.y(j.cfg.a)).toBeCloseTo(j.y, 12);
    // The coupling end swings the other way, straight on with the slope at A.
    expect(e.y(P.Z.shaftStart)).toBeCloseTo(P.Z.shaftStart * j.slopes.A, 12);
    expect(e.max * e.scale).toBeLessThanOrEqual(16);
    expect(e.max * e.scale).toBeGreaterThan(5);
    // The mating gear behind presses ours down: the shaft sags downwards (and a little forwards).
    expect(e.dir.y).toBeLessThan(-0.9);
    expect(e.dir.z).toBeGreaterThan(0);
    const facts = gearShaft.closeUp!.facts(720).map((f) => f.value);
    expect(facts[0]).toBe('2,8 / 30 µm');
  });

  it('stress view: the bending stays in the plane of the force, the torque between the keys, the thin end decides', () => {
    const j = P.analyse(P.DEFAULT_CONFIG);
    const m = stressModel(j, P.POWER_KW, 1);
    // The diagrams: M peaks under the gear, nothing over the ends; T only between the keys.
    expect(m.moment(j.cfg.a) / 1000).toBeCloseTo(P.BEAM.Mmax, 6);
    expect(m.moment(-30)).toBe(0);
    expect(m.moment(125)).toBe(0);
    expect(m.torque(0) / 1000).toBeCloseTo(P.TORQUE, 6);
    expect(m.torque(P.Z.shaftEnd)).toBe(0);
    expect(m.couplingKeywayPeak).toBeGreaterThan(m.gearKeywayPeak);
    const r = gearShaft.stress!.evaluate({ power: P.POWER_KW, KA: 1 }, 720, { shaft: 0, gear: 0 });
    const shaft = r.fields.find((f) => f.partId === 'shaft')!;
    // Under the gear, away from the keyway (the keyway is on top at angle 0): the fibre on the side of the force
    // (down, a little forwards) is loaded more than the one across it, and it stays so while the shaft turns.
    const R = j.cfg.d / 2;
    const down: [number, number, number] = [0, -R, j.cfg.a];
    const side: [number, number, number] = [R, 0, j.cfg.a];
    expect(shaft.stress(down)).toBeGreaterThan(shaft.stress(side) * 1.5);
    const turned = gearShaft.stress!.evaluate({ power: P.POWER_KW, KA: 1 }, 720, { shaft: 1, gear: 1 });
    expect(turned.fields.find((f) => f.partId === 'shaft')!.stress(down)).toBeCloseTo(shaft.stress(down), 6);
    expect(r.warnings[0].level).toBe('ok');
  });

  it('mounting errors: a low pedestal, an open axial chain, two locating supports', () => {
    const md = gearShaft.mounting!;
    const at = (label: string) => md.evaluate(md.presets.find((x) => x.label.en === label)!.values, 0);
    const right = at('Right');
    expect(right.warnings.map((w) => w.level)).toEqual(['ok']);
    expect(right.poses.shaft.axis).toEqual([1, -0, 0]);
    // B 0.2 mm low: 1.67 mrad of tilt on top of the bending, 50 µm across the face of the gear.
    const low = at('Pedestal B 0.2 mm lower');
    expect(low.warnings[0].level).toBe('error');
    expect(low.values[0].value).toBe('1,67 mrad');
    expect(low.values[2].value).toBe('50 µm');
    expect(low.poses.shaft.axis[1]).toBeLessThan(0); // B goes down
    expect(low.poses.gear.axis).toEqual(low.poses.shaft.axis);
    // A short sleeve: the gear slides off the collar (shown larger); a forgotten ring is an error.
    const sleeve = at('Short sleeve');
    expect(sleeve.warnings[0].level).toBe('warn');
    expect(sleeve.poses.gear.origin[0]).toBeGreaterThan(0);
    expect(at('Forgotten ring').warnings[0].level).toBe('error');
    // Both supports located: the 55 µm of growth at +40 K has nowhere to go.
    const both = at('Two locating supports');
    expect(both.warnings[0].level).toBe('error');
    expect(both.values[4].value).toBe('55 µm');
  });

  it('measures the bearing journal ø35 k6: only 35.01 is good, the nominal 35.00 is too small', () => {
    const md = gearShaft.measure!;
    expect(md.spec).toEqual({ nominal: 35, es: 0.018, ei: 0.002 });
    let seed = 7;
    const rng = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const s = md.samples(5, rng);
    expect(s[0]).toMatchObject({ actual: 35.01, verdict: 'ok' }); // the model’s own shaft
    expect(new Set(s.map((x) => x.verdict))).toEqual(new Set(['ok', 'rework', 'scrap']));
    const nominal = s.find((x) => x.actual === 35);
    expect(nominal?.verdict).toBe('scrap');
    expect(nominal?.explain.en).toContain('nominal');
    for (const x of s) expect(x.verdict).toBe(x.actual > 35.018 ? 'rework' : x.actual < 35.002 ? 'scrap' : 'ok');
  });

  it('overloads the shaft: the keys give way first, the shaft itself bends last', () => {
    const f = failureTorques(P.analyse(P.DEFAULT_CONFIG));
    expect(f.keys).toBeCloseTo(706, 0);
    expect(f.bearing).toBeCloseTo((99.47 * 15300) / 1742.5, 0);
    expect([f.keys, f.keyways, f.bearing, f.endYield, f.tooth, f.seatYield]).toEqual([f.keys, f.keyways, f.bearing, f.endYield, f.tooth, f.seatYield].sort((a, b) => a - b));
    const r = gearShaft.overload!.evaluate({ load: 900 }, 0);
    expect(r.marks?.find((m) => m.partId === 'bearingA')?.color).toBe('#ffb020');
    expect(r.marks?.find((m) => m.partId === 'bearingB')?.color).toBe('#5fbf7f');
    expect(r.marks?.find((m) => m.partId === 'gear')?.color).toBe('#5fbf7f');
  });

  it('fatigue: the gear seat lasts for ever at 7.5 kW and breaks at the end of its keyway at ten times the power', () => {
    const j = P.analyse(P.DEFAULT_CONFIG);
    const model = seatFatigue(j, 7.5, 16);
    expect(model.sigmaA).toBeCloseTo(j.sigmaB, 6);
    expect(model.N).toBe(Infinity);
    expect(model.sigmaD).toBeGreaterThan(100);
    expect(model.sigmaD).toBeLessThan(120);
    expect(seatFatigue(j, 75, 63).N).toBeLessThan(1e6);
    expect(seatFatigue(j, 75, 4).S).toBeGreaterThan(seatFatigue(j, 75, 63).S);
    const r = gearShaft.fatigue!.evaluate({ power: 75, Rz: 63 }, 0);
    expect(r.warnings[0].level).toBe('error');
    expect(r.marks).toEqual([{ partId: 'shaft', color: '#ff5a3c' }]);
  });

  it('working cycle: warm, the shaft grows 55 µm from bearing A and is back at rest after cooling', () => {
    expect(motionCycle(0)).toEqual({ speed: 0, dT: 0 });
    expect(motionCycle(10).dT).toBe(40);
    expect(growthAt(40) * 1000).toBeCloseTo(55.2, 1);
    expect(motionCycle(16.999).dT).toBeLessThan(0.01);
    const m = gearShaft.motions![0];
    const grow = new THREE.Group();
    m.pose(10, (id) => (id === 'grow' ? grow : undefined), () => undefined);
    expect((grow.scale.x - 1) * P.SPAN).toBeCloseTo(growthAt(40) * 100, 6);
    m.pose(0, (id) => (id === 'grow' ? grow : undefined), () => undefined);
    expect(grow.scale.x).toBe(1);
  });
});
