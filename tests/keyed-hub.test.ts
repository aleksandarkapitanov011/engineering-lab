/**
 * Keyed shaft–hub joint (Learn basics → keys and splines): data checks with English inline everywhere, the lesson
 * checks (every worked problem recomputed), the numbers of the model against hand-worked values, every part
 * builds, and the key fits its two keyways.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { checkMechanism } from '../src/core/quality';
import { checkLesson, lessonAt } from '../src/core/education';
import { GDT_NOTES } from '../src/ui/gdt';
import { createMaterialKit } from '../src/three/materials';
import { keyedHub } from '../src/mechanisms/keyed-hub';
import * as P from '../src/mechanisms/keyed-hub/params';
import { failureTorques } from '../src/mechanisms/keyed-hub/overload';
import { shaftFatigue } from '../src/mechanisms/keyed-hub/fatigue';
import { cycleAt as motionCycle } from '../src/mechanisms/keyed-hub/motion';

describe('keyed shaft–hub joint', () => {
  it('is registered in the keys and splines folder', () => {
    expect(getMechanism('keyed-hub')?.category).toBe('shaft-hub');
  });

  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(keyedHub, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(keyedHub.lesson!)).toEqual([]);
    const at = (l: 'beginner' | 'intermediate' | 'engineer') => lessonAt(keyedHub.lesson!, l);
    expect(at('beginner').formulas.length).toBeLessThan(at('intermediate').formulas.length);
    expect(at('intermediate').examples.length).toBeLessThan(at('engineer').examples.length);
    expect(keyedHub.quiz).toBe(keyedHub.lesson!.quiz);
  });

  it('works out the joint from the drive and the key table', () => {
    expect(P.TORQUE).toBeCloseTo(149.2, 1); // 9549 · 15 / 960
    expect(P.KEY).toMatchObject({ b: 8, h: 7, t1: 4, t2: 3.3, L: 40 });
    expect(P.KEY_LW).toBe(40); // form B
    expect(P.KEY_PRESSURE).toBeCloseTo(82.9, 1); // 2 · 149 200 / (30 · 3 · 40)
    expect(P.KEY_SAFETY).toBeGreaterThan(1.1);
    expect(P.LW_CAST).toBeGreaterThan(P.Z.hub1 - P.Z.hub0); // a cast iron hub would need more than the hub
    expect(P.SPLINE_PRESSURE).toBeLessThan(P.KEY_PRESSURE / 1.8);
  });

  it('keeps the parts in place along the shaft', () => {
    // The keyway lies inside the hub seat and inside the hub; the shaft ends inside the hub (washer clamps the hub).
    expect(P.Z.keyway0).toBeGreaterThan(P.Z.shoulder1);
    expect(P.Z.keyway1).toBeLessThan(P.Z.shaftEnd);
    expect(P.Z.shaftEnd).toBeLessThan(P.Z.hub1);
    expect(P.Z.hub0).toBe(P.Z.shoulder1);
    expect(P.Z.washer0).toBe(P.Z.hub1);
    // The key: tight on its sides, a gap on top (t1 + t2 > h), deeper in the shaft than in the hub.
    expect(P.KEY.t1 + P.KEY.t2).toBeGreaterThan(P.KEY.h);
    expect(P.KEY.t1).toBeGreaterThan(P.KEY.h / 2);
    // The bolt reaches into the shaft but not past the tapped depth (16 mm).
    const tip = P.Z.washer1 - P.END_BOLT.length;
    expect(tip).toBeLessThan(P.Z.shaftEnd);
    expect(P.Z.shaftEnd - tip).toBeLessThanOrEqual(16);
  });

  it('has a parameter lab that rebuilds the joint and checks the key pressure', () => {
    const lab = keyedHub.lab!;
    const levels = (i: number) => lab.evaluate(lab.presets![i].values).warnings.map((w) => w.level);
    expect(levels(0)).toContain('ok'); // the model: 15 kW, B 40, steel hub
    expect(levels(1)).toContain('error'); // the same in a cast iron hub
    expect(levels(2)).toContain('ok'); // cast iron at half the power
    expect(levels(3)).toContain('error'); // form A: lw = L − b
    expect(levels(4)).toContain('error');
    const j = P.analyse({ ...P.DEFAULT_CONFIG, form: 'A' });
    expect(j.lw).toBe(32);
    expect(j.p).toBeCloseTo((2 * P.TORQUE * 1000) / (30 * 3 * 32), 9);
    expect(j.Lreq).toBeCloseTo(j.lwReq + 8, 9);
    // The variant is a whole model with its own key.
    const m = lab.evaluate({ ...lab.presets![4].values }).mechanism!;
    expect(m.parts.find((p) => p.id === 'key')!.meta.name.en).toContain('B 8 × 7 × 25');
    // Every key length fits in the hub seat, clear of the shoulder and of the chamfer at the shaft end.
    for (const L of P.KEY_LENGTHS) {
      const k = P.keywayFor(L);
      expect(k.z1 - k.z0).toBe(L);
      expect(k.z0).toBeGreaterThanOrEqual(P.Z.shoulder1);
      expect(k.z1).toBeLessThanOrEqual(P.Z.shaftEnd - 1);
    }
  });

  it('balances the forces on the key and the torque of the belts', () => {
    const fd = keyedHub.forces!;
    expect(fd.still).toBe(true); // drawn on the model at rest, the key on top
    const r = fd.evaluate({ power: 15, KA: 1 }, 0);
    const torqueX = (a: (typeof r.arrows)[number]) => {
      const n = Math.hypot(...a.dir);
      const F = a.dir.map((d) => (d / n) * a.magnitude);
      return a.at[1] * F[2] - a.at[2] * F[1]; // (r × F)·x
    };
    const belts = r.arrows.filter((a) => a.group === 'belt' && a.label.startsWith('F'));
    // The belts turn the pulley about +X with the torque T (N·mm).
    expect(belts.reduce((s, a) => s + torqueX(a), 0)).toBeCloseTo(P.TORQUE * 1000, 0);
    const key = r.arrows.filter((a) => a.group === 'key');
    expect(key[0].magnitude).toBeCloseTo((2 * P.TORQUE * 1000) / P.D, 6);
    expect(key[0].dir[2] + key[1].dir[2]).toBe(0); // the hub and the shaft push from opposite sides
    expect(r.warnings.map((w) => w.level)).toEqual(['ok']);
    expect(fd.evaluate({ power: 15, KA: 1.5 }, 0).warnings[0].level).toBe('error'); // shocks crush the keyway
  });

  it('shows the key up close: the two loaded flanks and their pressures', () => {
    const cu = keyedHub.closeUp!;
    expect(cu.button!.en).toBe('Key');
    const facts = cu.facts(0).map((f) => f.value);
    expect(facts).toContain('82,9 MPa'); // the hub side, h − t1 = 3 mm high
    expect(facts).toContain('62,2 MPa'); // the shaft side, t1 = 4 mm high
  });

  it('paints the stresses: the key bears most towards the shoulder, whatever the angle of the shaft', () => {
    const sd = keyedHub.stress!;
    const at = (angle: number) => sd.evaluate({ power: 15, KA: 1 }, 0, { shaft: angle, hub: angle });
    const r0 = at(0);
    expect(r0.warnings.map((w) => w.level)).toEqual(['ok']);
    expect(r0.plots).toHaveLength(2);
    const key = (r: typeof r0) => r.fields.find((f) => f.partId === 'key')!;
    const { z0, z1 } = P.keywayFor(P.KEY.L);
    // On the hub flank (+x in the material frame, above the shaft surface), near each end of the key.
    const yHub = P.D / 2 + 1.5;
    const nearShoulder = key(r0).stress([P.KEY.b / 2, yHub, z0 + 1]);
    const nearEnd = key(r0).stress([P.KEY.b / 2, yHub, z1 - 1]);
    expect(nearShoulder).toBeGreaterThan(1.3 * P.KEY_PRESSURE);
    expect(nearEnd).toBeLessThan(P.KEY_PRESSURE);
    // Turned by 90°, the same material point lies elsewhere in the frame the scene gives: the field follows it.
    const a = Math.PI / 2;
    const turned = (p: [number, number, number]): [number, number, number] => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];
    expect(key(at(a)).stress(turned([P.KEY.b / 2, yHub, z0 + 1]))).toBeCloseTo(nearShoulder, 9);
    // More power: the key in the hub fails first.
    expect(sd.evaluate({ power: 15, KA: 1.5 }, 0, {}).warnings[0].level).toBe('error');
  });

  it('shows the mounting errors: a worn key, a loose hub, a loose end bolt, no gap on top', () => {
    const md = keyedHub.mounting!;
    const levels = (i: number) => md.evaluate(md.presets[i].values, 0).warnings.map((w) => w.level);
    expect(levels(0)).toEqual(['ok']);
    expect(levels(1)).toContain('error'); // worn: the key bears on its edges, about 1.5 p
    expect(levels(2)).toContain('warn'); // loose hub: rocks under the belt pull
    expect(levels(3)).toContain('error'); // the hub left the shoulder
    expect(levels(4)).toContain('error'); // the key wedges the hub
    // The hub body shows the error: moved off the shoulder, turned over the play; the shaft stays.
    const xH = (P.Z.hub0 + P.Z.hub1) / 2;
    const gap = md.evaluate({ fit: 2, bore: 1, gap: 1.5, top: 1 }, 0).poses;
    expect(gap.shaft).toBeUndefined();
    expect(gap.hub.origin[0] + gap.hub.axis[0] * xH).toBeCloseTo(xH + 1.5 * 3, 9);
    const worn = md.evaluate(md.presets[1].values, 0).poses.hub;
    expect(Math.abs(worn.phase)).toBeGreaterThan(0.05);
    const right = md.evaluate(md.presets[0].values, 0).poses.hub;
    expect(right.phase).toBeCloseTo(0, 9);
    expect(right.axis).toEqual([1, 0, 0]);
  });

  it('measures the keyway depth across the shaft: good, shallow (rework) and too deep (scrap)', () => {
    const md = keyedHub.measure!;
    expect(md.spec).toEqual({ nominal: 26, es: 0, ei: -0.2 });
    let seed = 11;
    const rng = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const s = md.samples(5, rng);
    expect(s[0]).toMatchObject({ actual: 26, verdict: 'ok' }); // the model’s own shaft: t1 = 4
    expect(new Set(s.map((x) => x.verdict))).toEqual(new Set(['ok', 'rework', 'scrap']));
    for (const x of s) {
      expect(x.actual).toBeGreaterThanOrEqual(md.range[0]);
      expect(Math.round(x.actual * 100) / 100).toBe(x.actual);
      const want = x.actual > 26 ? 'rework' : x.actual < 25.8 ? 'scrap' : 'ok';
      expect(x.verdict).toBe(want);
    }
  });

  it('turns the key with the shaft about the shaft axis (the key part sits on the axis)', () => {
    const key = keyedHub.parts.find((p) => p.id === 'key')!;
    expect(key.position[0]).toBe(0);
    expect(key.position[1]).toBe(0);
    const box = new THREE.Box3().setFromObject(key.build({ materials: createMaterialKit() }));
    expect((box.min.y + box.max.y) / 2).toBeCloseTo(P.D / 2 - P.KEY.t1 + P.KEY.h / 2, 1);
  });

  it('builds every part into a model of a sensible size', () => {
    const kit = createMaterialKit();
    const all = new THREE.Box3();
    for (const p of keyedHub.parts) {
      const o = p.build({ materials: kit });
      o.position.set(...p.position);
      const pivot = new THREE.Group();
      const body = keyedHub.kinematics.bodies.find((b) => b.id === p.body);
      if (body) pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...body.axis));
      pivot.add(o);
      pivot.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(pivot);
      expect(b.isEmpty(), p.id).toBe(false);
      all.union(b);
    }
    const size = all.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(P.Z.boltHead1 - P.Z.shaftStart, -1); // along the shaft
    expect(size.y).toBeCloseTo(P.PEDESTAL.axisH + P.PULLEY.outerD / 2, -1); // base to the top of the pulley
    expect(size.z).toBeCloseTo(P.PEDESTAL.baseW, -1);
  });

  it('draws every sheet', () => {
    for (const d of keyedHub.drawings) expect(d.render()).toContain('<svg');
  });

  it('overloads the key: the hub keyway gives way first, the key shears last; a cast iron hub crumbles sooner', () => {
    const f = failureTorques(P.analyse(P.DEFAULT_CONFIG));
    expect(f.hub).toBeCloseTo(612, 0);
    expect([f.hub, f.key, f.shaftFlank, f.shaftYield, f.keyShear, f.keyBreak]).toEqual([...[f.hub, f.key, f.shaftFlank, f.shaftYield, f.keyShear, f.keyBreak]].sort((a, b) => a - b));
    const cast = failureTorques(P.analyse({ ...P.DEFAULT_CONFIG, hub: 'castIron' }));
    expect(cast.hub).toBeLessThan(f.hub);
    const ov = keyedHub.overload!.evaluate({ load: 850 }, 0);
    expect(ov.marks?.find((m) => m.partId === 'pulley')?.color).toBe('#ffb020');
    expect(ov.marks?.find((m) => m.partId === 'shaft')?.color).toBe('#ffe066');
  });

  it('fatigue: the bearing seat, not the keyway, is the dangerous spot of the overhung pulley', () => {
    const f = shaftFatigue(P.analyse(P.DEFAULT_CONFIG), 15, 16);
    expect(f.Fr).toBeCloseTo(4000, -1);
    expect(f.bearing.sigmaA / f.keyway.sigmaA).toBeCloseTo(75 / 20, 6);
    expect(f.bearing.S).toBeLessThan(f.keyway.S);
    expect(f.bearing.N).toBe(Infinity);
    expect(f.bearing.S).toBeCloseTo(1.3, 1);
    const r = keyedHub.fatigue!.evaluate({ power: 22, Rz: 16 }, 0);
    expect(r.warnings[0].level).toBe('error');
    expect(r.marks).toEqual([{ partId: 'shaft', color: '#ff5a3c' }]);
  });

  it('working cycle: the belt pull tilts the turning parts and a point by the bearing turns red on top', () => {
    expect(motionCycle(0)).toEqual({ speed: 0, load: 0 });
    expect(motionCycle(5)).toEqual({ speed: 1, load: 1 });
    const m = keyedHub.motions![0];
    const root = new THREE.Group();
    const turning = new THREE.Group();
    const shaft = new THREE.Group();
    root.add(turning);
    turning.add(shaft);
    const rig = (id: string) => (id === 'turning' ? turning : undefined);
    const part = (id: string) => (id === 'shaft' ? shaft : undefined);
    m.pose(5, rig, part);
    expect(turning.rotation.z).toBeLessThan(0);
    const mark = shaft.getObjectByName('work-mark') as THREE.Mesh;
    expect(mark.position.y).toBeGreaterThan(14);
    expect((mark.material as THREE.MeshBasicMaterial).color.getHexString()).toBe('ff5a3c');
    m.pose(0, rig, part);
    expect(shaft.getObjectByName('work-mark')).toBeUndefined();
    expect(turning.rotation.z).toBe(0);
    expect(m.rates!(5)).toEqual({ shaft: 1, hub: 1 });
  });
});
