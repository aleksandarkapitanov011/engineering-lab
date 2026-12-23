/**
 * Roller chain drive (Learn basics → belt and chain drives): data checks with English inline everywhere, the lesson
 * checks (every worked problem recomputed), the design worked by hand – speeds, rated power, forces, links and centre
 * distance – the loop of the model exactly LINKS links long with the rollers in the seats of both sprockets however
 * far they turn, the kinematics, and every part builds into a model of a sensible size.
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
});
