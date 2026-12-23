/**
 * Roller chain drive (Learn basics → belt and chain drives): data checks with English inline everywhere, the lesson
 * checks (every worked problem recomputed), the design worked by hand – speeds, rated power, forces, links and centre
 * distance – the loop of the model exactly LINKS links long with the rollers in the seats of both sprockets however
 * far they turn, the kinematics, every part builds into a model of a sensible size, and the tools of the Model tab.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { checkMechanism } from '../src/core/quality';
import { checkLesson, lessonAt } from '../src/core/education';
import { GDT_NOTES } from '../src/ui/gdt';
import { createMaterialKit } from '../src/three/materials';
import { chainDrive } from '../src/mechanisms/chain-drive';
import * as P from '../src/mechanisms/chain-drive/params';
import { driveChain, SEAT_R } from '../src/mechanisms/chain-drive/parts';
import * as LD from '../src/mechanisms/chain-drive/loads';
import { tensionAt, teethCarrying } from '../src/mechanisms/chain-drive/closeup';
import { KEY_ALLOW, STEEL_ALLOW, chainAllow, stressModel } from '../src/mechanisms/chain-drive/stress';
import { LIMIT, NOMINAL, ORDER_AT, elongationOf, rollersAt } from '../src/mechanisms/chain-drive/measure';
import { ANGLE_ALLOWED, mountedOf } from '../src/mechanisms/chain-drive/mounting';
import { failureTorques } from '../src/mechanisms/chain-drive/overload';
import { CHAIN_REQUIRED, fatigueOf } from '../src/mechanisms/chain-drive/fatigue';
import { STAGES, cycleAt } from '../src/mechanisms/chain-drive/motion';

type P3 = [number, number, number];

describe('Roller chain drive', () => {
  it('is registered in the belt and chain drives folder', () => {
    expect(getMechanism('chain-drive')?.category).toBe('belt-chain');
  });

  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(chainDrive, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(chainDrive.lesson!)).toEqual([]);
    const at = (l: 'beginner' | 'intermediate' | 'engineer') => lessonAt(chainDrive.lesson!, l);
    expect(at('beginner').formulas.length).toBeLessThan(at('intermediate').formulas.length);
    expect(at('intermediate').examples.length).toBeLessThan(at('engineer').examples.length);
    expect(chainDrive.quiz).toBe(chainDrive.lesson!.quiz);
  });

  it('designs the drive by the rating method', () => {
    const d = P.D0;
    expect(d.n1).toBeCloseTo(1450 / 7, 6);
    expect(d.n2).toBeCloseTo(103.57, 2);
    expect(d.P1).toBeCloseTo(7.2, 9);
    expect(d.T1).toBeCloseTo(331.9, 1);
    expect(d.T2).toBeCloseTo(650.6, 1);
    expect(d.i).toBe(2);
    expect(d.d1).toBeCloseTo(154.32, 2);
    expect(d.d2).toBeCloseTo(307.58, 2);
    expect(d.v).toBeCloseTo(1.6661, 4);
    // 16A on 19 teeth at 207 min⁻¹: the plates govern, 8.72 kW against 7.2 kW.
    expect(d.rating.rated).toBe(d.rating.linkPlate);
    expect(d.rating.rated).toBeCloseTo(8.716, 3);
    expect(d.ratingSafety).toBeCloseTo(1.21, 2);
    expect(d.forces.F).toBeCloseTo(4321.4, 1);
    expect(d.staticSafety).toBeCloseTo(12.84, 2);
    expect(d.jointP).toBeCloseTo(24.07, 2);
    expect(d.polygon).toBeCloseTo(0.01364, 5);
    expect(d.wearLimit).toBeCloseTo(67.06, 2);
    // The keys: the drum key carries twice the torque on a larger shaft.
    expect(d.keyOutP).toBeLessThan(120);
    expect(d.keyDrumP).toBeLessThan(120);
  });

  it('closes the loop on the links: a little shorter than taut, for 2 % sag', () => {
    expect(P.D0.aTaut).toBeCloseTo(751.73, 2);
    expect(P.D0.a).toBeLessThan(P.D0.aTaut);
    expect(P.D0.aTaut - P.D0.a).toBeLessThan(2);
    expect(P.LOOP.total).toBeCloseTo(P.LINKS, 6);
    expect(Math.hypot(P.DRUM.x, P.DRUM.y)).toBeCloseTo(P.D0.a, 6);
    // Every link spans one pitch, the joints between the sprockets and the runs included.
    for (let k = 0; k < P.LINKS; k++) {
      const a = P.LOOP.at(k + 0.37);
      const b = P.LOOP.at(k + 1.37);
      expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(P.CHAIN.p, 1);
    }
    // The slack side hangs below its chord by the sag, the tight side is straight and above.
    const mid = P.LOOP.at(P.LOOP.lA1 + P.LOOP.lS / 2);
    const chordMid = [(P.LOOP.low1[0] + P.LOOP.low2[0]) / 2, (P.LOOP.low1[1] + P.LOOP.low2[1]) / 2];
    expect(chordMid[1] - mid[1]).toBeCloseTo(P.SAG, 0);
    expect(P.LOOP.up1[1]).toBeGreaterThan(P.LOOP.low1[1]);
  });

  it('keeps the rollers in the seats of both sprockets as they turn', () => {
    const kit = createMaterialKit();
    const def = chainDrive.parts.find((p) => p.id === 'chain')!;
    const g = def.build({ materials: kit });
    const rollers = g.getObjectByName('links-rollers') as THREE.InstancedMesh;
    const m = new THREE.Matrix4();
    const v = new THREE.Vector3();
    for (const angle of [0, 0.123, 1, 2.5]) {
      driveChain(g, angle);
      let onSmall = 0;
      let onLarge = 0;
      for (let i = 0; i < rollers.count; i++) {
        rollers.getMatrixAt(i, m);
        // Both rollers of the inner link: at x = 0 and x = p of the link.
        for (const x of [0, P.CHAIN.p]) {
          v.set(x, 0, 0).applyMatrix4(m);
          const r1 = Math.hypot(v.x, v.y);
          if (Math.abs(r1 - P.R1) < 0.01) {
            // The nearest seat of the small sprocket, turned by `angle`.
            const s = ((Math.atan2(v.y, v.x) - P.LOOP.phase1 - angle) * P.Z1) / (2 * Math.PI);
            expect(Math.abs(s - Math.round(s))).toBeLessThan(1e-3);
            onSmall++;
          }
          const r2 = Math.hypot(v.x - P.DRUM.x, v.y - P.DRUM.y);
          if (Math.abs(r2 - P.R2) < 0.01) {
            const s = ((Math.atan2(v.y - P.DRUM.y, v.x - P.DRUM.x) - P.LOOP.phase2 - (angle * P.Z1) / P.Z2) * P.Z2) / (2 * Math.PI);
            expect(Math.abs(s - Math.round(s))).toBeLessThan(1e-3);
            onLarge++;
          }
        }
      }
      // About half of the wrap rollers belong to inner links (the others are the outer links' joints).
      expect(onSmall).toBeGreaterThanOrEqual(Math.floor(P.LOOP.lA1) - 1);
      expect(onLarge).toBeGreaterThanOrEqual(Math.floor(P.LOOP.lA2) - 1);
    }
    // The seat is a little larger than the roller.
    expect(SEAT_R).toBeGreaterThan(P.CHAIN.d1 / 2);
    expect(SEAT_R - P.CHAIN.d1 / 2).toBeLessThan(0.3);
  });

  it('turns the drum the same way, slower by the ratio of the teeth', () => {
    const link = chainDrive.kinematics.links[0];
    expect(link).toMatchObject({ from: 'driver', to: 'drum', zFrom: P.Z1, zTo: P.Z2 });
    const drum = chainDrive.kinematics.bodies.find((b) => b.id === 'drum')!;
    expect((Math.atan2(drum.origin[1], drum.origin[0]) * 180) / Math.PI).toBeCloseTo(P.INCLINE_DEG, 6);
  });

  it('builds every part into a model of a sensible size', () => {
    const kit = createMaterialKit();
    const all = new THREE.Box3();
    for (const p of chainDrive.parts) {
      const o = p.build({ materials: kit });
      o.position.set(...p.position);
      const pivot = new THREE.Group();
      const body = chainDrive.kinematics.bodies.find((b) => b.id === p.body);
      if (body) pivot.position.set(...body.origin);
      pivot.add(o);
      pivot.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(pivot);
      expect(b.isEmpty(), p.id).toBe(false);
      all.union(b);
    }
    const size = all.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(P.BASE.x1 - P.BASE.x0, -2);
    expect(size.z).toBeLessThan(1000);
    expect(size.y).toBeLessThan(800);
  });
  it('runs the chain: the slack side hangs by its weight, the tight side carries the pull', () => {
    const s = LD.chainState(P.D0, P.POWER_KW);
    // The slack side from the catenary is about 120 N at 2 % sag; pulled tight it is ten times more.
    expect(s.F2).toBeGreaterThan(100);
    expect(s.F2).toBeLessThan(150);
    expect(LD.chainState(P.D0, P.POWER_KW, 0.002).F2).toBeGreaterThan(9 * s.F2);
    expect(s.F1).toBeCloseTo(s.F + s.F2, 9);
    expect(s.F).toBeCloseTo(P.D0.forces.F, 6);
    // The pull on the shafts is hardly more than F, and under the 1.15·F of the method.
    expect(s.shaftLoad).toBeGreaterThan(s.F);
    expect(s.shaftLoad).toBeLessThan(s.shaftMethod);
    // The drum shaft is in balance: the bearings take the chain, the belt and the weight of the drum.
    for (const i of [0, 1]) expect(s.onLarge[i] + s.onDrum[i] + s.W[i] + s.RA[i] + s.RB[i]).toBeCloseTo(0, 6);
    // The belt grips the drum with the take-up; the gear unit takes the pull at the sprocket.
    expect(s.belt.grip).toBeGreaterThan(s.belt.Fu);
    expect(s.shaftLoad).toBeLessThan(s.gearFrAllowed);
    expect(Math.min(s.lifeFront, s.lifeRear)).toBeGreaterThan(LD.L10H_REQUIRED);
    // The tooth share: a little over 0.7 on 19 teeth, more on 38.
    expect(LD.toothShare(P.Z1)).toBeCloseTo(0.709, 2);
    expect(LD.toothShare(P.Z2)).toBeGreaterThan(LD.toothShare(P.Z1));
  });

  it('the lab rebuilds the drive and finds what limits it', () => {
    const lab = chainDrive.lab!;
    const at = (i: number) => lab.evaluate(lab.presets[i].values);
    const by = (i: number, level: string) => at(i).warnings.filter((w) => w.level === level).map((w) => w.text.en ?? '');
    expect(at(0).warnings[0].level).toBe('ok');
    // 11 kW is over the rating of the chain; i = 14 halves the speed, so the pull doubles and so does the use.
    expect(by(1, 'error').some((t) => t.startsWith('The chain carries'))).toBe(true);
    expect(by(2, 'error').some((t) => t.startsWith('The chain carries'))).toBe(true);
    // A crusher at Ks = 1.8 needs more chain; pulled tight or very slack, the sag is wrong.
    expect(by(3, 'error').some((t) => t.startsWith('The chain carries'))).toBe(true);
    expect(by(4, 'warn').some((t) => t.startsWith('The chain is pulled tight'))).toBe(true);
    expect(by(5, 'warn').some((t) => t.startsWith('A sag of 6.0 %'))).toBe(true);
    // The rebuilt model follows the configuration.
    expect(at(2).mechanism.maxInputRpm).toBe(Math.round(P.RPM / 14));
    for (let i = 0; i < lab.presets.length; i++) expect(JSON.stringify(at(i).values)).not.toMatch(/NaN|Infinity/);
  });

  it('the forces: the shafts carry little more than the pull, the belt bends the drum shaft more', () => {
    const f = chainDrive.forces!;
    const r = f.evaluate({ power: P.POWER_KW, sag: 2 }, P.D0.n1);
    expect(r.warnings[0].level).toBe('ok');
    expect(r.checks.every((c) => c.safety >= c.required)).toBe(true);
    const n = (g: string) => r.arrows.filter((a) => a.group === g).length;
    expect([n('sides'), n('shafts'), n('bearings')]).toEqual([4, 2, 5]);
    const s = LD.chainState(P.D0, P.POWER_KW);
    expect(r.arrows.find((a) => a.group === 'shafts')!.magnitude).toBeLessThan(1.1 * s.F);
    // The belt on the drum pulls harder than the chain on the sprocket.
    expect(s.onDrum[0]).toBeGreaterThan(s.shaftLoad);
    // Pulled tight, the chain loads the shafts even at rest.
    const rest = f.evaluate({ power: 0, sag: 0.2 }, P.D0.n1);
    expect(rest.warnings.some((w) => w.level === 'warn')).toBe(true);
    expect(rest.arrows.find((a) => a.group === 'shafts')!.magnitude).toBeGreaterThan(1500);
    for (const a of r.arrows) expect(a.magnitude).toBeGreaterThan(0);
  });

  it('the close-up: the tension falls tooth by tooth on the small sprocket, rises on the large one', () => {
    const s = LD.chainState(P.D0, P.POWER_KW);
    const L = P.LOOP;
    // F₁ along the tight side, F₂ along the slack side.
    expect(tensionAt(s, L.total - L.lU / 2)).toBe(s.F1);
    expect(tensionAt(s, L.lA1 + L.lS / 2)).toBe(s.F2);
    // Round the small sprocket it only falls, round the large one it only rises.
    const small = Array.from({ length: Math.floor(L.lA1) }, (_, k) => tensionAt(s, k + 0.5));
    const large = Array.from({ length: Math.floor(L.lA2) }, (_, k) => tensionAt(s, L.lA1 + L.lS + k + 0.5));
    for (let k = 1; k < small.length; k++) expect(small[k]).toBeLessThan(small[k - 1]);
    for (let k = 1; k < large.length; k++) expect(large[k]).toBeGreaterThanOrEqual(large[k - 1]);
    expect(small[0]).toBeCloseTo(s.F2 + (s.F1 - s.F2) * LD.toothShare(P.Z1), 6);
    // Most of the pull is taken by the first teeth: fewer than in the wrap.
    expect(teethCarrying(P.Z1)).toBeLessThan(L.lA1);
    const c = chainDrive.closeUp!.createOverlay();
    const counts = Array.from({ length: 60 }, (_, i) => c.update(i * 0.37).contacts);
    expect(Math.max(...counts)).toBe(Math.round(s.F1));
    expect(Math.min(...counts)).toBe(Math.round(s.F2));
    c.dispose();
    expect(JSON.stringify(chainDrive.closeUp!.facts(P.D0.n1))).not.toMatch(/NaN|Infinity/);
  });

  it('the stress view: the chain plates and the keys work most, the shafts are half used', () => {
    const m = stressModel(P.D0, P.POWER_KW);
    // The plates: the allowed stress is what the rated pull gives, so their use is about the use of the rating.
    expect(m.platePeak / m.allow).toBeCloseTo((m.s.F1 * P.D0.cfg.Ks) / ((1000 * P.D0.rating.linkPlate) / P.D0.v), 6);
    expect(chainAllow(P.D0)).toBeGreaterThan(m.platePeak);
    expect(m.s.jointP).toBeLessThan(m.pa);
    expect(m.key1P).toBeLessThan(KEY_ALLOW);
    expect(m.key2P).toBeLessThan(KEY_ALLOW);
    expect(m.outShaft.peak).toBeLessThan(STEEL_ALLOW);
    expect(m.drumShaft.peak).toBeLessThan(STEEL_ALLOW);
    // The moment at the front bearing of the drum is the pull of the chain times the overhang.
    const at = m.drumShaft.momentAt(P.PILLOW_Z[0] + 1e-6);
    expect(Math.hypot(at[0], at[1])).toBeCloseTo(m.s.shaftLoad * (P.CHAIN_Z - P.PILLOW_Z[0]), 0);
    // Behind the rear bearing the shaft is free.
    const end = m.drumShaft.momentAt(P.PILLOW_Z[1] - 1);
    expect(Math.hypot(end[0], end[1])).toBeLessThan(1e-6 * m.s.shaftLoad);
    const r = chainDrive.stress!.evaluate({ power: P.POWER_KW, sag: 2 }, P.D0.n1, { driver: 0.3, drum: 0.2 });
    expect(r.warnings[0].level).toBe('ok');
    for (const f of r.fields) for (const p of [[60, 10, 40], [0, -30, 57], [12, 3, 9], [-30, 20, -100]] as P3[]) expect(Number.isFinite(f.stress(p))).toBe(true);
    // A link: the plate is most stressed at the edge of a hole, less at its waist.
    const chain = r.fields.find((f) => f.partId === 'chain')!;
    expect(chain.stress([P.CHAIN.d2 / 2 + 0.6, 0, 11])).toBeGreaterThan(chain.stress([P.CHAIN.p / 2, 8, 11]));
  });

  it('the measuring exercise: the elongation over 8 pitches between the rollers', () => {
    const ms = chainDrive.measure!;
    expect(ms.spec.nominal).toBeCloseTo(8 * P.CHAIN.p - P.CHAIN.d1, 9);
    expect(ms.spec.es).toBeCloseTo(0.03 * 8 * P.CHAIN.p, 2);
    expect(ms.inside).toBe(true);
    let seed = 11;
    const rng = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const samples = ms.samples(8, rng);
    expect(samples).toHaveLength(8);
    expect(samples[0].verdict).toBe('ok');
    expect(new Set(samples.map((x) => x.verdict))).toEqual(new Set(['ok', 'order', 'replace']));
    for (const x of samples) {
      const e = elongationOf(x.actual);
      expect(x.verdict).toBe(e > LIMIT + 1e-6 ? 'replace' : e > ORDER_AT + 1e-6 ? 'order' : 'ok');
      expect(x.actual).toBeGreaterThanOrEqual(ms.range[0]);
      expect(x.actual).toBeLessThanOrEqual(ms.range[1]);
      expect(x.explain.en).not.toMatch(/NaN|undefined/);
    }
    // The micrometer sits on the tight side: the nine rollers there are 8 pitches apart.
    for (const a of [0, 0.4, 2.1]) expect(rollersAt(a).len).toBeCloseTo(8 * P.CHAIN.p, 6);
    expect(NOMINAL).toBe(187.32);
  });
  it('the mounting view adds the offset and the angle and finds the wrong fitting', () => {
    const mt = chainDrive.mounting!;
    const levels = (v: Record<string, number>) => mt.evaluate(v, P.D0.n1).warnings.map((w) => w.level);
    for (const pr of mt.presets) {
      const r = mt.evaluate(pr.values, P.D0.n1);
      expect(r.warnings.length).toBeGreaterThan(0);
      expect(JSON.stringify(r.values)).not.toMatch(/NaN|Infinity/);
    }
    // The right fitting is the only one without a warning; every mistake is found.
    expect(levels(mt.presets[0].values)).toEqual(['ok']);
    for (const pr of mt.presets.slice(1)) expect(levels(pr.values).some((l) => l === 'error' || l === 'warn')).toBe(true);
    // 0.75 mm and 0.1° are each within the limit, together over it.
    expect(mountedOf(P.D0, 0.75, 0, 2, 1, 1).use).toBeLessThan(1);
    expect(mountedOf(P.D0, 0, 0.1, 2, 1, 1).use).toBeLessThan(1);
    expect(mountedOf(P.D0, 0.75, 0.1, 2, 1, 1).use).toBeGreaterThan(1);
    expect(ANGLE_ALLOWED).toBeCloseTo((Math.atan(1 / 300) * 180) / Math.PI, 9);
    // Pulled tight, the slack side pulls ten times harder.
    expect(mountedOf(P.D0, 0, 0, 0.2, 1, 1).s.F2).toBeGreaterThan(9 * mountedOf(P.D0, 0, 0, 2, 1, 1).s.F2);
    // The drum stays where it is when nothing is wrong.
    const pose = mt.evaluate(mt.presets[0].values, P.D0.n1).poses.drum;
    expect(pose.origin).toEqual([P.DRUM.x, P.DRUM.y, 0]);
    expect(pose.axis).toEqual([0, 0, 1]);
  });

  it('overloaded, nothing slips: the motor stalls first, the hub keyways go before the chain', () => {
    const f = failureTorques(P.D0);
    expect(f.motor).toBeCloseTo(2.9 * P.D0.T1, 6);
    // Every part holds more than the nominal; the large hub goes first, as it carries twice the torque.
    const steel = Object.entries(f).filter(([k]) => k !== 'motor');
    for (const [, T] of steel) expect(T).toBeGreaterThan(f.motor);
    expect(Math.min(...steel.map(([, T]) => T))).toBe(f.hub2);
    expect(f.chainYield).toBeLessThan(f.chainBreak);
    // The chain breaks when its tight side reaches the breaking load.
    expect((f.chainBreak * 2000) / P.D0.d1 + LD.chainState(P.D0, P.POWER_KW).F2).toBeCloseTo(P.CHAIN.Fu, 6);
    // The study runs at the nominal and past the last failure.
    const ov = chainDrive.overload!;
    const r = ov.evaluate({ load: P.D0.T1 }, P.D0.n1);
    expect(r.warnings.length).toBeGreaterThan(0);
    const past = ov.evaluate({ load: f.chainBreak + 1 }, P.D0.n1);
    expect(JSON.stringify(past.values)).not.toMatch(/NaN/);
  });

  it('fatigue: oiled, the chain wears out before its plates tire; dry, within weeks', () => {
    const f = fatigueOf(P.D0, P.POWER_KW, 1);
    expect(f.chain.wears).toBe(true);
    expect(f.chain.hours).toBeGreaterThan(CHAIN_REQUIRED);
    // The plates last the rated 15 000 h where their stress reaches that of the rated pull, longer below it.
    expect(f.chain.plateHours).toBeCloseTo(15000 * (f.chain.sigmaR / f.chain.sigma) ** 6, 6);
    expect(f.chain.plateHours).toBeGreaterThan(15000);
    expect(fatigueOf(P.D0, P.POWER_KW, 3).chain.hours).toBeLessThan(0.1 * f.chain.hours);
    expect(fatigueOf(P.D0, 11, 1).chain.wears).toBe(false);
    // The drum shaft is far below its endurance limit.
    expect(Number.isFinite(f.shaft.N)).toBe(false);
    expect(f.shaft.S).toBeGreaterThan(1.5);
    const fat = chainDrive.fatigue!;
    expect(fat.evaluate(fat.presets![0].values, P.D0.n1).warnings[0].level).toBe('ok');
    expect(fat.evaluate(fat.presets![2].values, P.D0.n1).warnings[0].level).toBe('error');
    for (const pr of fat.presets!) expect(JSON.stringify(fat.evaluate(pr.values, P.D0.n1).values)).not.toMatch(/NaN|Infinity/);
  });

  it('the working cycle: no slip, the start goes through the chain, the drive comes to rest', () => {
    const m = chainDrive.motions![0];
    for (let t = 0; t <= STAGES.rest; t += 0.25) {
      const r = m.rates!(t);
      expect(r.driver).toBe(r.drum);
      expect(m.captionAt!(t).en).not.toMatch(/NaN|undefined/);
    }
    expect(Math.max(...Array.from({ length: 40 }, (_, i) => cycleAt(i * 0.06).torque))).toBeCloseTo(P.START_RATIO, 6);
    expect(cycleAt(5).torque).toBe(1);
    expect(cycleAt(STAGES.rest - 0.1).speed).toBe(0);
  });
});
