/**
 * Jaw coupling (Learn basics → couplings): data checks with English inline everywhere, the lesson checks (every
 * worked problem recomputed), the rating, spider and key numbers of the model against hand-worked values, the
 * axial chain of the hubs, every part builds, and every sheet draws.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { checkMechanism } from '../src/core/quality';
import { checkLesson, lessonAt } from '../src/core/education';
import { GDT_NOTES } from '../src/ui/gdt';
import { createMaterialKit } from '../src/three/materials';
import { jawCoupling } from '../src/mechanisms/jaw-coupling';
import * as P from '../src/mechanisms/jaw-coupling/params';

describe('jaw coupling', () => {
  it('is registered in the couplings folder', () => {
    expect(getMechanism('jaw-coupling')?.category).toBe('couplings');
  });

  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(jawCoupling, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(jawCoupling.lesson!)).toEqual([]);
    const at = (l: 'beginner' | 'intermediate' | 'engineer') => lessonAt(jawCoupling.lesson!, l);
    expect(at('beginner').formulas.length).toBeLessThan(at('intermediate').formulas.length);
    expect(at('intermediate').examples.length).toBeLessThan(at('engineer').examples.length);
    expect(jawCoupling.quiz).toBe(jawCoupling.lesson!.quiz);
  });

  it('chooses the size and works out the spider and the keys', () => {
    const j = P.J0;
    expect(j.T).toBeCloseTo(49.39, 2); // 9549.3 · 7.5 / 1450
    expect(j.St).toBe(1.2); // 40 °C
    expect(j.Treq).toBeCloseTo(j.T * 1.25 * 1.2, 6);
    expect(j.Treq).toBeLessThan(P.COUPLING.TKN);
    expect(j.Tstart * j.St).toBeLessThan(P.COUPLING.TKmax);
    expect(j.safety).toBeCloseTo(2.56, 2);
    // Three legs on the mean radius carry the torque.
    expect(P.RM).toBe(33);
    expect(j.legF).toBeCloseTo((j.T * 1000) / (3 * 33), 6);
    expect(j.p).toBeCloseTo(j.legF / (P.JAW_H * P.OVERLAP), 6);
    expect(j.p).toBeCloseTo(1.78, 2);
    expect(j.pRated).toBeCloseTo((j.p * P.COUPLING.TKN) / j.T, 6);
    // The twist of the elastomer, about a degree.
    expect(j.CT).toBeCloseTo(2316, -1);
    expect((j.twist * 180) / Math.PI).toBeCloseTo(1.22, 2);
    expect(j.squeeze).toBeCloseTo(j.twist * P.RM, 6);
    // The keys are far below the allowed pressure; the smaller pump shaft is the more loaded.
    expect(j.keyPumpP).toBeGreaterThan(j.keyMotorP);
    expect(j.keyPumpP).toBeLessThan(P.P_ALLOW_KEY / 2);
    // A misalignment of the allowed size pushes the bearings with C_r · ΔKr.
    expect(P.analyse({ ...P.DEFAULT_CONFIG, radial: P.ALLOW.radial }).Fmis).toBeCloseTo(255, 6);
  });

  it('lays the hubs out: gap E, jaw clearance s, overlap, keys inside the hubs', () => {
    const X = P.X;
    const C = P.COUPLING;
    expect(X.hubB0 - X.hubA1).toBe(C.E);
    expect(X.hubA1 - X.hubA0).toBe(C.hubL);
    expect(X.hubB1 - X.hubB0).toBe(C.hubL);
    expect(X.hubB0 - X.jawA).toBe(C.s); // the jaws of A stop s short of hub B
    expect(X.jawB - X.hubA1).toBe(C.s);
    expect(X.jawA - X.jawB).toBe(P.OVERLAP);
    expect(P.OVERLAP).toBe(20);
    expect(X.spider1 - X.spider0).toBeLessThanOrEqual(C.E - 2); // the spider stays clear of both hub faces
    expect(X.keyA - P.KEY_LENGTH / 2).toBeGreaterThanOrEqual(X.hubA0);
    expect(X.keyA + P.KEY_LENGTH / 2).toBeLessThanOrEqual(X.hubA1);
    expect(X.keyB - P.KEY_LENGTH / 2).toBeGreaterThanOrEqual(X.hubB0);
    expect(X.keyB + P.KEY_LENGTH / 2).toBeLessThanOrEqual(X.hubB1);
    expect(X.motorShaftEnd).toBeLessThan(X.hubA1); // the shaft ends stay inside the hubs
    expect(X.pumpShaftEnd).toBeGreaterThan(X.hubB0);
    expect(Math.max(P.BORE.motor, P.BORE.pump)).toBeLessThanOrEqual(C.boreMax);
    expect(P.KEY_MOTOR.b).toBe(10);
    expect(P.KEY_PUMP.b).toBe(10);
  });

  it('builds every part into a model of a sensible size', () => {
    const kit = createMaterialKit();
    const all = new THREE.Box3();
    for (const p of jawCoupling.parts) {
      const o = p.build({ materials: kit });
      o.position.set(...p.position);
      const pivot = new THREE.Group();
      const body = jawCoupling.kinematics.bodies.find((b) => b.id === p.body);
      if (body) pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...body.axis));
      pivot.add(o);
      pivot.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(pivot);
      expect(b.isEmpty(), p.id).toBe(false);
      all.union(b);
    }
    const size = all.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(P.BASE.x1 - P.BASE.x0, -1);
    expect(size.z).toBeCloseTo(P.BASE.w, -1);
  });

  it('the spider sits between the jaws without touching them', () => {
    const kit = createMaterialKit();
    const box = (id: string) => new THREE.Box3().setFromObject(jawCoupling.parts.find((p) => p.id === id)!.build({ materials: kit }));
    const spider = box('spider');
    expect(spider.max.z - spider.min.z).toBeCloseTo(P.X.spider1 - P.X.spider0, 0);
    expect(spider.max.x).toBeLessThanOrEqual(P.COUPLING.jawRo);
  });

  it('the lab rebuilds the drive and finds what limits it', () => {
    const lab = jawCoupling.lab!;
    const at = (i: number) => lab.evaluate(lab.presets[i].values);
    const errorsOf = (i: number) => at(i).warnings.filter((w) => w.level === 'error').map((w) => w.text.en ?? '');
    expect(at(0).warnings[0].level).toBe('ok');
    // A crusher at 60 °C needs more than the rated torque of the 92 Shore A spider.
    expect(errorsOf(1).some((t) => t.startsWith('T·KA·St'))).toBe(true);
    // 0.3 mm out of line: too much, and 450 N on the bearings.
    expect(errorsOf(2).some((t) => t.includes('450 N'))).toBe(true);
    // At 2900 min⁻¹ the spider takes less offset.
    const fast = P.analyse({ ...P.DEFAULT_CONFIG, rpm: 2900 });
    expect(fast.allowRadial).toBeLessThan(P.J0.allowRadial);
    expect(errorsOf(3).some((t) => t.startsWith('The axes'))).toBe(true);
    // 22 kW with the harder spider: the spider holds, the pump key does not.
    expect(errorsOf(4).some((t) => t.startsWith('The pressure on the pump key'))).toBe(true);
    expect(errorsOf(4).some((t) => t.startsWith('T·KA·St'))).toBe(false);
    const hard = P.analyse({ ...P.DEFAULT_CONFIG, shore: 98 });
    expect(hard.CT).toBeGreaterThan(1.5 * P.J0.CT);
    expect(hard.safety).toBeGreaterThan(P.J0.safety);
    // The rebuilt model follows the configuration.
    const m = at(4).mechanism!;
    expect(m.parts.find((p) => p.id === 'spider')!.meta.name.en).toContain('98 Shore A');
    expect(m.maxInputRpm).toBe(1450);
  });

  it('the forces carry the torque across on three legs and two keys', () => {
    const f = jawCoupling.forces!;
    const base = f.evaluate({ power: 7.5, KA: 1, radial: 0 }, 0);
    expect(base.warnings[0].level).toBe('ok');
    const legs = base.arrows.filter((a) => a.group === 'legs');
    expect(legs).toHaveLength(6);
    // Three legs on the mean radius carry the whole torque.
    expect((3 * legs[0].magnitude * P.RM) / 1000).toBeCloseTo(P.J0.T, 3);
    expect(base.arrows.some((a) => a.group === 'misalign')).toBe(false);
    const off = f.evaluate({ power: 7.5, KA: 1, radial: 0.3 }, 0);
    expect(off.arrows.filter((a) => a.group === 'misalign')).toHaveLength(2);
    expect(off.checks.find((c) => c.unit === 'mm')!.safety).toBeLessThan(1);
    expect(off.warnings.some((w) => w.level === 'error')).toBe(true);
    const crusher = f.evaluate({ power: 7.5, KA: 2.5, radial: 0 }, 0);
    expect(crusher.checks[0].safety).toBeLessThan(base.checks[0].safety);
    expect(f.evaluate({ power: 0, KA: 1, radial: 0 }, 0).arrows).toHaveLength(0);
  });

  it('the close-up loads each leg once per turn with an offset', async () => {
    const C = await import('../src/mechanisms/jaw-coupling/closeup');
    const j = P.J0;
    // Without an offset the three driving legs carry the leg force, the other three nothing.
    const still = C.legLoads(j, 0, 0.7);
    still.forEach((q, i) => expect(q).toBeCloseTo(C.isDriving(i) ? j.legF : 0, 6));
    // With an offset the driving legs still carry the torque together, but swing by ±k·e.
    const e = 0.2;
    for (const angle of [0, 0.4, 1.3, 2.9]) {
      const q = C.legLoads(j, e, angle);
      expect(((q[0] + q[2] + q[4]) * P.RM) / 1000).toBeCloseTo(j.T, 6);
    }
    const r = C.legRange(j, e);
    expect(r.max - j.legF).toBeCloseTo(C.legStiffness(j) * e, 6);
    // An offset larger than the squeeze lifts a leg off its jaw.
    expect(C.legRange(j, j.squeeze * 1.2).min).toBe(0);
    expect(C.offsetOf(j)).toBe(C.SHOWN_OFFSET);
    expect(jawCoupling.closeUp!.facts(1450).length).toBeGreaterThan(5);
  });

  it('the stress view checks every link the torque passes', async () => {
    const S = await import('../src/mechanisms/jaw-coupling/stress');
    const m = S.stressModel(P.J0, 7.5, 1, 0);
    const use = Object.fromEntries(m.links.map((l) => [l.name.en, l.value / l.limit]));
    // As the intro says: the thin pump shaft key is used more than the spider, the jaws hardly at all.
    expect(use['key B']).toBeGreaterThan(use.spider);
    expect(use['jaws A']).toBeLessThan(0.15);
    expect(m.pMax).toBeCloseTo(P.J0.p, 6);
    // An offset bends both shafts and swings the leg pressure.
    const off = S.stressModel(P.J0, 7.5, 1, 0.3);
    expect(off.motorShaft.peak).toBeGreaterThan(m.motorShaft.peak);
    expect(off.pumpShaft.peak).toBeGreaterThan(m.pumpShaft.peak);
    expect(off.pMax).toBeGreaterThan(m.pMax);
    const r = jawCoupling.stress!.evaluate({ power: 22, KA: 1, radial: 0 }, 1450, { motor: 0.3, spider: 0.3, pump: 0.3 });
    expect(r.fields.map((f) => f.partId).sort()).toEqual(['hubA', 'hubB', 'keyA', 'keyB', 'motorShaft', 'pumpShaft', 'spider']);
    expect(r.warnings.some((w) => w.level === 'error' && (w.text.en ?? '').startsWith('Key B'))).toBe(true);
    for (const f of r.fields) expect(Number.isFinite(f.stress([10, 20, 0]))).toBe(true);
  });

  it('the mounting view finds every fitting mistake', () => {
    const mnt = jawCoupling.mounting!;
    const at = (i: number) => mnt.evaluate(mnt.presets[i].values, 1450);
    const levels = (i: number) => at(i).warnings.map((w) => w.level);
    expect(levels(0)).toEqual(['ok']);
    // Each share under its limit, but together over 100 %.
    const both = mnt.presets[3].values;
    expect(both.radial).toBeLessThan(P.J0.allowRadial);
    expect(both.angular).toBeLessThan(P.J0.allowAngularDeg);
    expect(levels(3)).toContain('error');
    // Hubs pushed together: metal on metal; too far apart: less overlap, more pressure.
    expect(at(4).warnings[0].text.en).toContain('metal on metal');
    const M = mnt.presets[5].values;
    expect(2 * (P.COUPLING.E - P.COUPLING.s) - M.E).toBeLessThan(P.OVERLAP);
    expect(levels(5)).toContain('warn');
    expect(levels(6)).toEqual(['error']);
    expect(levels(7)).toEqual(['error']);
    // The offset moves the pump shaft and the spider half as much; the motor shaft stays.
    const poses = at(1).poses;
    expect(poses.pump.origin[1]).toBeGreaterThan(0);
    expect(poses.spider.origin[1]).toBeCloseTo(poses.pump.origin[1] / 2, 9);
    expect(poses.motor).toBeUndefined();
  });

  it('the measuring exercise checks the gap E between the hubs', () => {
    const meas = jawCoupling.measure!;
    expect(meas.inside).toBe(true);
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const batch = meas.samples(5, rng);
    expect(batch).toHaveLength(5);
    expect(batch[0]).toMatchObject({ actual: P.COUPLING.E, verdict: 'ok' });
    for (const k of ['ok', 'small', 'large']) expect(batch.some((x) => x.verdict === k)).toBe(true);
    for (const x of batch) {
      expect(Math.abs(x.actual * 100 - Math.round(x.actual * 100))).toBeLessThan(1e-9);
      const off = x.actual - meas.spec.nominal;
      expect(x.verdict).toBe(off > meas.spec.es + 1e-9 ? 'large' : off < meas.spec.ei - 1e-9 ? 'small' : 'ok');
      expect(x.actual).toBeGreaterThan(meas.range[0]);
      expect(x.actual).toBeLessThan(meas.range[1]);
    }
  });

  it('the overload breaks the spider first, the steel in its own order after it', async () => {
    const O = await import('../src/mechanisms/jaw-coupling/overload');
    const f = O.failureTorques(P.J0);
    expect(f.spider).toBeCloseTo(P.J0.grade.TKmax / P.J0.St, 6);
    const order = [f.spider, f.hubKeywayB, f.hubKeywayA, f.keyB, f.keyA];
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1]);
    // The jaws, short and thick, are last of all.
    expect(f.jaws).toBeGreaterThan(Math.max(f.pumpShaft, f.motorShaft, f.shaftKeywayA, f.shaftKeywayB));
    // A hot spider fails sooner; a 98 Shore A spider outlasts the keyway in hub B, and the note says so.
    expect(O.failureTorques(P.analyse({ ...P.DEFAULT_CONFIG, tempC: 80 })).spider).toBeLessThan(f.spider);
    const hard = P.analyse({ ...P.DEFAULT_CONFIG, shore: 98 });
    const fh = O.failureTorques(hard);
    expect(fh.spider).toBeGreaterThan(fh.hubKeywayB);
    expect(O.createOverload(hard).note?.en).toContain('no longer the fuse');
    expect(jawCoupling.overload).toBeDefined();
  });

  it('the fatigue adds the pulsation of the pump and the swing of the offset on the spider', async () => {
    const F = await import('../src/mechanisms/jaw-coupling/fatigue');
    const j = P.J0;
    // The model: a centrifugal pump, no offset – the vanes alone, far from the limit; the shaft does not bend.
    const m = F.fatigueOf(j, 0, 0, 40);
    expect(m.spider.fPump).toBeCloseTo((6 * j.cfg.rpm) / 60, 9);
    expect(m.spider.use).toBeLessThan(0.3);
    expect(m.shaft.S).toBe(Infinity);
    // A piston pump and the allowed offset: each within the limit alone, together not.
    const pis = F.fatigueOf(j, 2, 0, 40);
    const off = F.fatigueOf(j, 0, 0.17, 40);
    const both = F.fatigueOf(j, 2, 0.17, 40);
    expect(pis.spider.use).toBeLessThan(1);
    expect(off.spider.useOffset).toBeLessThan(1);
    expect(both.spider.use).toBeCloseTo(pis.spider.usePump + off.spider.useOffset, 9);
    expect(both.spider.use).toBeGreaterThan(1);
    // Heat lowers what the spider takes: the piston pump alone fails at 80 °C.
    expect(F.fatigueOf(j, 2, 0, 80).spider.use).toBeGreaterThan(1);
    // The steel hardly feels the offset: the pump shaft stays far below its endurance limit.
    expect(both.shaft.S).toBeGreaterThan(20);
    expect(both.shaft.N).toBe(Infinity);
    const r = jawCoupling.fatigue!.evaluate({ pump: 2, radial: 0.17, temp: 40 }, j.cfg.rpm);
    expect(r.warnings.map((w) => w.level)).toEqual(['error', 'info']);
    expect(r.marks?.find((k) => k.partId === 'spider')).toBeDefined();
    expect(r.plots).toHaveLength(3);
  });

  it('the working motion twists the spider with the torque and puts everything back at rest', async () => {
    const M = await import('../src/mechanisms/jaw-coupling/motion');
    const j = P.J0;
    const def = jawCoupling.motions![0];
    // The start pulls the most, the shock comes next, running is the nominal twist, rest is none.
    const peak = (t0: number, t1: number) => Math.max(...Array.from({ length: 201 }, (_, i) => M.cycleAt(t0 + ((t1 - t0) * i) / 200).torque));
    expect(peak(0, 2.5)).toBeCloseTo(P.START_RATIO, 2);
    expect(peak(6, 7.2)).toBeCloseTo(M.SHOCK, 2);
    expect(M.twistAt(j, 4)).toBeCloseTo(j.twist, 9);
    expect(M.cycleAt(def.duration - 0.01)).toEqual({ speed: 0, torque: 0 });
    // The pose: the pump lags by the drawn twist, the spider by half; at t = 0 nothing is turned and the guard is back.
    const rigs = new Map([['pump', { rotation: { x: 0 } }], ['spider', { rotation: { x: 0 } }]]);
    const guard = { visible: true };
    const rig = (id: string) => rigs.get(id) as never;
    def.pose(4, rig, (id) => (id === 'guard' ? (guard as never) : undefined));
    expect(rigs.get('pump')!.rotation.x).toBeCloseTo(-M.EXAGGERATION * j.twist, 9);
    expect(rigs.get('spider')!.rotation.x).toBeCloseTo((-M.EXAGGERATION * j.twist) / 2, 9);
    expect(guard.visible).toBe(false);
    def.pose(0, rig, (id) => (id === 'guard' ? (guard as never) : undefined));
    expect(rigs.get('pump')!.rotation.x).toBeCloseTo(0, 12);
    expect(guard.visible).toBe(true);
    expect(def.captionAt!(6.6).en).toContain('shock');
  });

  it('draws every sheet', () => {
    for (const d of jawCoupling.drawings) expect(d.render()).toContain('<svg');
  });
});
