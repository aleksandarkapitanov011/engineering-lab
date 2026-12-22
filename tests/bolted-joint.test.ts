/**
 * Bolted joint (Learn basics → bolts and threads): data checks with English inline everywhere, the lesson checks
 * (every worked problem recomputed), the numbers of the model against hand-worked values, every part builds,
 * nothing runs through anything else except the intended contacts.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { checkMechanism } from '../src/core/quality';
import { checkLesson, lessonAt } from '../src/core/education';
import { GDT_NOTES } from '../src/ui/gdt';
import { createMaterialKit } from '../src/three/materials';
import { boltedJoint } from '../src/mechanisms/bolted-joint';
import * as P from '../src/mechanisms/bolted-joint/params';
import { failureLoads } from '../src/mechanisms/bolted-joint/overload';
import { boltCycle, threadLimit } from '../src/mechanisms/bolted-joint/fatigue';
import { cycleAt, EXAGGERATION } from '../src/mechanisms/bolted-joint/motion';
import { lt } from '../src/i18n';
import { threadFacts } from '../src/mechanisms/bolted-joint/closeup';
import { mountedOf } from '../src/mechanisms/bolted-joint/mounting';
import { stretchOf } from '../src/mechanisms/bolted-joint/measure';

describe('bolted joint', () => {
  it('is registered in the bolts and threads folder', () => {
    expect(getMechanism('bolted-joint')?.category).toBe('fasteners');
  });

  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(boltedJoint, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(boltedJoint.lesson!)).toEqual([]);
    // More to read at every level up, and questions at each.
    const n = (l: 'beginner' | 'intermediate' | 'engineer') => lessonAt(boltedJoint.lesson!, l);
    expect(n('beginner').formulas.length).toBeLessThan(n('intermediate').formulas.length);
    expect(n('intermediate').examples.length).toBeLessThan(n('engineer').examples.length);
    expect(boltedJoint.quiz).toBe(boltedJoint.lesson!.quiz);
  });

  it('computes the joint from the M10 – 8.8 data', () => {
    expect(P.AS).toBeCloseTo(58.0, 1); // ISO 898-1 table: 58.0 mm²
    expect(P.PRELOAD).toBeCloseTo(0.7 * 640 * 58.0, -2); // ≈ 26 kN
    expect(P.TORQUE).toBeGreaterThan(40); // handbook value for μ = 0.12: about 44–46 N·m
    expect(P.TORQUE).toBeLessThan(48);
    expect(P.PHI).toBeGreaterThan(0.05); // stiff plates: a small share of the load reaches the bolt
    expect(P.PHI).toBeLessThan(0.2);
    expect(P.JOINT.opens).toBe(false);
    // The bolt sticks out of the nut by at least two pitches, and the thread starts inside the clamp.
    expect(P.Y.nutBottom - P.Y.tip).toBeGreaterThan(2 * P.BOLT.pitch);
    expect(P.Y.threadEnd).toBeLessThan(P.Y.plateTop);
    expect(P.Y.threadEnd).toBeGreaterThan(P.Y.nutTop);
  });

  it('has a parameter lab that rebuilds the joint and checks the tightening', () => {
    const lab = boltedJoint.lab!;
    const at = (values: Record<string, number>) => {
      const v = Object.fromEntries(lab.params.map((p) => [p.id, p.default]));
      return lab.evaluate({ ...v, ...values });
    };
    const levels = (r: ReturnType<typeof at>) => r.warnings.map((w) => w.level);
    // The model itself: tightened to 70 % of Re by the equivalent stress’s yardstick, nothing wrong.
    const base = at({});
    expect(levels(base)[0]).toBe('ok');
    expect(P.analyse({ ...P.DEFAULT_CONFIG }).preload).toBeCloseTo(P.PRELOAD, 6);
    // Every preset builds a model; the M8 with the torque of an M10 yields, the greased M10 comes close.
    for (const pr of lab.presets) expect(at(pr.values).mechanism.parts.length, pr.label.bg).toBe(6);
    expect(levels(at({ d: 8 }))).toContain('error');
    expect(levels(at({ mu: 0.08 }))).toContain('error');
    expect(levels(at({ torque: 8 }))).toContain('error'); // too loose: the plates separate under FA
    // A larger bolt comes with its own nut, washers and holes.
    const m12 = at({ d: 12 }).mechanism;
    expect(m12.parts.find((p) => p.id === 'nut')!.meta.name.bg).toContain('M12');
    expect(P.geometryFor(12).hole).toBe(13.5);
    for (const d of P.BOLT_SIZES) {
      const g = P.geometryFor(d);
      expect(g.y.nutBottom - g.y.tip, `M${d}`).toBeGreaterThan(2 * g.bolt.pitch); // sticks out of the nut
      expect(g.y.threadEnd, `M${d}`).toBeGreaterThan(g.y.nutTop); // the thread reaches into the clamp
      expect(g.y.threadEnd, `M${d}`).toBeLessThan(g.y.plateTop);
    }
  });

  it('splits the working load by the joint diagram and checks the joint in service', () => {
    const f = boltedJoint.forces!;
    const ok = f.evaluate({ FA: 10000, FQ: 0 }, 20);
    expect(ok.warnings.map((w) => w.level)).toEqual(['ok']);
    const fs = P.JOINT.FS;
    expect(ok.arrows[0].magnitude).toBeCloseTo(fs, 6); // the bolt force of the lesson’s joint diagram
    // Beyond Fv / (1 − Φ) ≈ 28 kN the plates separate; a shear load above FK·μ makes them slip.
    expect(f.evaluate({ FA: 30000, FQ: 0 }, 20).warnings[0].level).toBe('error');
    const slip = f.evaluate({ FA: 10000, FQ: 3000 }, 20);
    expect(slip.checks.find((c) => c.unit === 'kN')!.safety).toBeLessThan(1);
    expect(slip.arrows.some((a) => a.label.startsWith('FQ'))).toBe(true);
  });

  it('shows the thread up close: self-locking, about a third on the first turn', () => {
    const f = threadFacts(P.analyse(P.DEFAULT_CONFIG));
    expect(f.turns).toBeCloseTo(8.4 / 1.5, 9);
    expect(f.selfLocking).toBe(true); // 3.03° < 7.89°
    expect(f.shares[0]).toBeGreaterThan(0.3);
    expect(f.pressure).toBeCloseTo(201.5, 0);
    expect(boltedJoint.closeUp!.button?.en).toBe('Thread');
    expect(boltedJoint.closeUp!.facts(20).length).toBeGreaterThan(5);
  });

  it('paints a stress field that peaks at the first engaged turn', () => {
    const r = boltedJoint.stress!.evaluate({ FA: 10000 }, 20, {});
    expect(r.fields.map((f) => f.partId).sort()).toEqual(['bolt', 'nut', 'plateBottom', 'plateTop', 'washerBottom', 'washerTop']);
    const bolt = r.fields.find((f) => f.partId === 'bolt')!;
    const { y, bolt: b } = P.geometryFor(10);
    const at = (yy: number, r0 = b.d / 2): number => bolt.stress([r0, yy, 0]);
    const firstTurn = at(y.nutTop - 0.75);
    expect(firstTurn).toBeGreaterThan(at((y.headUnder + y.threadEnd) / 2)); // more than the plain shank
    expect(firstTurn).toBeGreaterThan(at(y.threadEnd)); // and more than the run-out of the thread
    expect(at(y.nutTop - 0.75, 0)).toBeLessThan(firstTurn / 2); // the notch acts at the surface only
    expect(at(y.nutBottom - 1)).toBeLessThan(at(y.nutTop + 1) / 5); // below the nut the bolt is free
    expect(r.plots).toHaveLength(2);
  });

  it('shows the mounting errors: scatter of the method, settling, a tilted face, a missing washer', () => {
    const md = boltedJoint.mounting!;
    const levels = (v: Record<string, number>) => md.evaluate(v, 20).warnings.map((w) => w.level);
    expect(levels({ method: 3, tilt: 0, washer: 1 })).toEqual(['ok']); // torque wrench, as designed
    expect(levels({ method: 4, tilt: 0, washer: 1 })).toEqual(['ok']);
    expect(levels({ method: 2, tilt: 0, washer: 1 })).toContain('error'); // impact wrench: the loosest bolts open
    expect(levels({ method: 3, tilt: 0.5, washer: 1 })).toContain('error'); // bending of a tilted face
    expect(levels({ method: 3, tilt: 0, washer: 0 })).toContain('warn');
    const j = P.analyse(P.DEFAULT_CONFIG);
    const r = mountedOf(j, 3, 0, true);
    expect(r.band.max).toBeCloseTo(j.preload, 6); // the table torque gives the largest preload
    expect(r.band.max / r.band.min).toBeCloseTo(1.6, 9);
    const pose = md.evaluate({ method: 3, tilt: 0.5, washer: 1 }, 20).poses.nut;
    // The nut turns about the centre of its bearing face: that point stays where it was.
    const top = P.Y.nutTop;
    expect(pose.origin[0] + pose.axis[0] * top).toBeCloseTo(0, 9);
    expect(pose.origin[1] + pose.axis[1] * top).toBeCloseTo(top, 9);
  });

  it('checks the tightening by the bolt’s stretch', () => {
    const md = boltedJoint.measure!;
    const j = P.analyse(P.DEFAULT_CONFIG);
    const { L0, stretch } = stretchOf(j);
    expect(L0).toBeCloseTo(56.4, 9); // l + k = 50 + 6.4
    expect(stretch).toBeCloseTo(j.preload / j.cBolt, 9);
    expect(stretch).toBeGreaterThan(0.05); // about 0.06 mm for 26 kN
    expect(stretch).toBeLessThan(0.07);
    let seed = 7;
    const rng = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const s = md.samples(5, rng);
    expect(s[0].actual).toBeCloseTo(md.spec.nominal, 9); // the model’s own bolt comes first and is right
    expect(s[0].verdict).toBe('ok');
    expect(new Set(s.map((x) => x.verdict))).toEqual(new Set(['ok', 'loose', 'over']));
    for (const x of s) {
      expect(x.actual).toBeGreaterThanOrEqual(md.range[0]);
      expect(x.actual).toBeLessThanOrEqual(md.range[1]);
      expect(Math.round(x.actual * 100) / 100).toBe(x.actual); // on the micrometer’s 0.01 mm
    }
  });

  it('builds every part into a model of a sensible size', () => {
    const kit = createMaterialKit();
    const all = new THREE.Box3();
    for (const p of boltedJoint.parts) {
      const o = p.build({ materials: kit });
      o.position.set(...p.position);
      const pivot = new THREE.Group();
      // A body part sits in its body's frame: local +Z along the body axis (as in three/mechanismScene.ts).
      const body = boltedJoint.kinematics.bodies.find((b) => b.id === p.body);
      if (body) pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...body.axis));
      pivot.add(o);
      pivot.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(pivot);
      expect(b.isEmpty(), p.id).toBe(false);
      all.union(b);
    }
    const size = all.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(P.PLATE.w, 0);
    expect(size.z).toBeCloseTo(P.PLATE.depth, 0);
  });

  it('stacks the parts without overlap along the bolt axis', () => {
    // Head on the washer on the upper plate; washer and nut under the lower plate (faces touch, nothing overlaps).
    expect(P.Y.headUnder - P.WASHER.h).toBe(P.Y.plateTop);
    expect(P.Y.nutTop + P.WASHER.h).toBe(P.Y.plateBottom);
    expect(P.Y.nutTop - P.NUT.m).toBe(P.Y.nutBottom);
    // The bolt passes the holes with clearance on every side.
    expect(P.HOLE_D - P.BOLT.d).toBeGreaterThan(0.5);
  });

  it('draws every sheet in both languages', () => {
    for (const d of boltedJoint.drawings) expect(d.render()).toContain('<svg');
  });

  it('overloads the joint: the plates part, then the bolt yields, then it breaks; the plate is never crushed', () => {
    const f = failureLoads(P.analyse(P.DEFAULT_CONFIG));
    expect(f.open).toBeCloseTo(28.4, 1);
    expect(f.yield).toBeCloseTo(36.0, 1);
    expect(f.fracture).toBeCloseTo((800 * P.AS) / 1000, 3);
    expect(f.crush).toBe(Infinity);
    const ov = boltedJoint.overload!;
    const at = (load: number) => ov.evaluate({ load }, 0);
    const nominal = at(10);
    expect(nominal.warnings.map((w) => w.level)).toEqual(['ok']);
    expect(nominal.marks?.every((m) => m.color === '#5fbf7f')).toBe(true);
    const past = at(40);
    expect(past.warnings.map((w) => w.level)).toEqual(['warn', 'error', 'info']);
    expect(past.marks?.find((m) => m.partId === 'bolt')?.color).toBe('#ffb020');
    expect(past.marks?.find((m) => m.partId === 'plateTop')?.color).toBe('#3c9dff');
    expect(at(50).marks?.find((m) => m.partId === 'bolt')?.color).toBe('#ff5a3c');
    expect(past.checks.map((c) => c.limit)).toEqual([f.open, f.yield, f.fracture]);
  });

  it('fatigue: the clamped bolt lasts for ever, a half-tightened one breaks, rolling after hardening helps', () => {
    const j = P.analyse(P.DEFAULT_CONFIG);
    const model = boltCycle(j, P.FA, j.preload);
    expect(model.opens).toBe(false);
    expect(model.sigmaA).toBeCloseTo((j.phi * P.FA) / (2 * P.AS), 6);
    const fat = boltedJoint.fatigue!;
    expect(fat.evaluate({ FA: 10, preload: 100, after: 0 }, 0).warnings.map((w) => w.level)).toEqual(['ok']);
    const half = fat.evaluate({ FA: 20, preload: 50, after: 0 }, 0);
    expect(half.warnings.map((w) => w.level)).toEqual(['warn', 'error']);
    expect(half.marks).toEqual([{ partId: 'bolt', color: '#ff5a3c' }]);
    expect(threadLimit(j, j.preload / 2, true)).toBeGreaterThan(threadLimit(j, j.preload / 2, false));
    const after = fat.evaluate({ FA: 20, preload: 50, after: 1 }, 0);
    expect(after.checks[0].safety).toBeGreaterThan(half.checks[0].safety);
  });

  it('working cycle: tightened by a few degrees, the plates part only past 28 kN, back at rest at the end', () => {
    const j = P.analyse(P.DEFAULT_CONFIG);
    const rest = cycleAt(j, 0);
    expect([rest.angle, rest.lift, rest.stretch, rest.gap]).toEqual([0, 0, 0, 0]);
    expect((rest.theta * 180) / Math.PI).toBeCloseTo(15.5, 1);
    const tight = cycleAt(j, 2);
    expect(tight.stretch).toBeCloseTo(j.preload / j.cBolt, 9);
    expect(tight.gap).toBe(0);
    const peak = cycleAt(j, 5.5);
    expect(peak.FA).toBeGreaterThan(j.preload / (1 - j.phi));
    expect(peak.FK).toBe(0);
    expect(peak.gap * EXAGGERATION).toBeGreaterThan(1);
    expect(cycleAt(j, 4).gap).toBe(0);
    const end = cycleAt(j, 15.999);
    expect(Math.abs(end.lift)).toBeLessThan(1e-3);
    expect(cycleAt(j, 12).lift).toBeLessThan(-4);
    const m = boltedJoint.motions![0];
    expect(lt(m.captionAt!(5.5))).toContain('плочите се разделят');
  });
});
