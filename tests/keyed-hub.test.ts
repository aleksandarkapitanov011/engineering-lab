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
});
