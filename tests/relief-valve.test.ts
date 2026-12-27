/**
 * Relief valve (Learn basics → springs): data checks with English inline everywhere, the lesson checks (every worked
 * problem recomputed), the spring and valve numbers of the model against hand-worked values, the heights along the
 * axis (what sits on what, and the clearances), the working cycle, every part builds, and every sheet draws.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { checkMechanism } from '../src/core/quality';
import { checkLesson, lessonAt } from '../src/core/education';
import { GDT_NOTES } from '../src/ui/gdt';
import { createMaterialKit } from '../src/three/materials';
import { reliefValve } from '../src/mechanisms/relief-valve';
import { springGeometry } from '../src/mechanisms/relief-valve/parts';
import * as P from '../src/mechanisms/relief-valve/params';

describe('relief valve', () => {
  const v = P.V0;

  it('is registered in the springs folder', () => {
    expect(getMechanism('relief-valve')?.category).toBe('springs');
  });

  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(reliefValve, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(reliefValve.lesson!)).toEqual([]);
    const at = (l: 'beginner' | 'intermediate' | 'engineer') => lessonAt(reliefValve.lesson!, l);
    expect(at('beginner').formulas.length).toBeLessThan(at('intermediate').formulas.length);
    expect(at('intermediate').examples.length).toBeLessThan(at('engineer').examples.length);
    expect(reliefValve.quiz).toBe(reliefValve.lesson!.quiz);
  });

  it('balances the spring against the pressure on the seat', () => {
    expect(P.AREA).toBeCloseTo(50.27, 2); // π·8²/4
    expect(v.F1).toBeCloseTo(502.65, 2); // 10 MPa · 50.27 mm²
    expect(v.R).toBeCloseTo(23.845, 3); // 81 500·256 / (8·15 625·7)
    expect(v.s1).toBeCloseTo(21.08, 2);
    expect(v.L1).toBeCloseTo(48.92, 2);
    // Opening the valve takes a hair of lift and a bar and a quarter more.
    expect(v.lift).toBeGreaterThan(0.25);
    expect(v.lift).toBeLessThan(0.28);
    expect(v.pFull * P.AREA).toBeCloseTo(v.F1 + v.R * v.lift, 6);
    expect(v.override).toBeCloseTo(0.0125, 3);
    expect(v.heatKw).toBeCloseTo((v.pFull * 30) / 60, 6);
    // One turn of the screw: 1.5 mm · R / A = 7.12 bar.
    expect(v.barPerTurn).toBeCloseTo(7.116, 2);
    expect(v.turns * v.barPerTurn).toBeCloseTo(v.cfg.setBar, 6);
  });

  it('checks the wire, the solid length and the gaps (EN 13906-1)', () => {
    expect(v.w).toBe(6.25);
    expect(v.k).toBeCloseTo(6.75 / 5.5, 12);
    expect(v.tau1).toBeCloseTo(500.0, 1); // 8·502.65·25 / (π·64)
    expect(v.tau1k).toBeCloseTo(v.k * v.tau1, 9);
    expect(v.allow).toBe(870); // 0.5 · 1740
    expect(v.safety).toBeGreaterThan(1.7);
    expect(v.Lc).toBe(36);
    expect(v.Sa).toBeCloseTo(4.4406, 4);
    expect(v.gapsOk).toBe(true);
    expect(v.Fc).toBeCloseTo(v.R * 34, 9);
    expect(v.tauC).toBeCloseTo(806.4, 1);
    expect(v.solidOk).toBe(true);
    // The range of the bonnet stays below the gap limit, which stays below solid.
    expect(P.RANGE_BAR[1]).toBeLessThan(v.pGapLimit);
    expect(v.pGapLimit).toBeLessThan(v.pSolid / P.BAR);
    expect(P.analyse({ setBar: P.RANGE_BAR[1], flow: 30 }).gapsOk).toBe(true);
    expect(P.analyse({ setBar: 145, flow: 30 }).gapsOk).toBe(false);
    // Guided ends: no buckling; on balls only far beyond the working squeeze; one end free buckles early.
    expect(v.buckleGuided).toBe(Infinity);
    expect(v.buckleBalls).toBeCloseTo(35.4, 1);
    expect(v.buckleBalls).toBeGreaterThan(v.s1);
    expect(v.buckleFree).toBeLessThan(v.s1);
    expect(v.surge).toBeCloseTo(331.5, 0);
  });

  it('stacks the parts along the axis with their clearances', () => {
    const { Y, R } = P;
    // The cone meets the sharp edge of the seat on y = 0 (45° half angle).
    const rAt0 = R.coneTip + ((R.cone - R.coneTip) * (0 - Y.poppetTip)) / (Y.coneTop - Y.poppetTip);
    expect(rAt0).toBeCloseTo(P.SEAT.d / 2, 9);
    expect(R.cone - R.coneTip).toBeCloseTo(Y.coneTop - Y.poppetTip, 9);
    // The spring on its spigots and in the bores.
    expect(R.spigot).toBeLessThan(P.DI / 2);
    expect(P.DI / 2 - R.spigot).toBeCloseTo(0.3, 9);
    expect(P.DE / 2).toBeLessThan(R.bonnetBore);
    expect(P.DE / 2).toBeLessThan(R.chamber);
    expect(R.collar).toBeLessThan(R.chamber);
    expect(P.PLATE.r).toBeLessThan(R.bonnetBore);
    // The bonnet stands on the seal on the block; the tank port stays below the thread.
    expect(Y.tPort + R.tPort).toBeLessThanOrEqual(Y.threadBottom);
    expect(Y.tPort - R.tPort).toBeGreaterThanOrEqual(Y.seat);
    expect(R.bonnet).toBeLessThan(R.bonnetAf / 2);
    // Over the whole range the plate stays in the bore and the screw keeps its thread and its lock nut.
    for (const setBar of P.RANGE_BAR) {
      const a = P.analyse({ setBar, flow: 30 });
      const top = P.plateTop(a);
      expect(top).toBeLessThanOrEqual(Y.boreTop);
      expect(Y.bonnetTop - Math.max(top, Y.boreTop)).toBeGreaterThanOrEqual(P.SCREW.d * 0.8);
      expect(top + P.SCREW.length).toBeGreaterThan(Y.bonnetTop + P.LOCK_NUT.h + 2);
    }
  });

  it('plays the working cycle: shut, opening, full flow, shutting', () => {
    expect(P.cycleAt(0).lift).toBe(0);
    expect(P.cycleAt(0).p).toBeLessThan(v.pSet);
    expect(P.cycleAt(0.6).lift).toBeCloseTo(v.lift, 12);
    expect(P.cycleAt(0.6).p).toBeCloseTo(v.pFull, 12);
    expect(P.cycleAt(0.9).lift).toBe(0);
    for (let u = 0; u < 1; u += 0.01) {
      const c = P.cycleAt(u);
      // The spring force always balances the pressure while the poppet is off its seat.
      if (c.lift > 0) expect(c.p * P.AREA).toBeCloseTo(v.F1 + v.R * c.lift, 6);
      else expect(c.p).toBeLessThanOrEqual(v.pSet + 1e-12);
    }
    expect(P.cycleAt(1.25).lift).toBe(P.cycleAt(0.25).lift);
  });

  it('builds a spring of the right length and diameter, ends ground flat', () => {
    const g = springGeometry(v.L1);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.min.z).toBeCloseTo(0, 4);
    expect(b.max.z).toBeCloseTo(v.L1, 4);
    expect(b.max.x).toBeCloseTo(P.DE / 2, 1);
    expect(b.min.y).toBeCloseTo(-P.DE / 2, 1);
  });

  it('builds every part into a model of a sensible size', () => {
    const kit = createMaterialKit();
    const all = new THREE.Box3();
    for (const p of reliefValve.parts) {
      const o = p.build({ materials: kit });
      o.position.set(...p.position);
      const pivot = new THREE.Group();
      const body = reliefValve.kinematics.bodies.find((b) => b.id === p.body);
      if (body) pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...body.axis));
      pivot.add(o);
      pivot.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(pivot);
      expect(b.isEmpty(), p.id).toBe(false);
      all.union(b);
    }
    const size = all.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(P.BLOCK.w, 0);
    expect(all.min.y).toBeCloseTo(P.Y.bodyBottom, 6);
    expect(all.max.y).toBeCloseTo(P.plateTop() + P.SCREW.length, 1);
  });

  it('draws three sheets with an explanation for every tappable element', () => {
    expect(reliefValve.drawings.map((d) => d.id)).toEqual(['assembly', 'spring', 'calculation']);
    reliefValve.drawings.forEach((d, i) => {
      const svg = d.render();
      expect(svg).toContain('viewBox="0 0 420 297"');
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
      const keys = [...new Set([...svg.matchAll(/data-note="([^"]+)"/g)].map((m) => m[1]))];
      expect(keys.length).toBeGreaterThan(8);
      expect(keys.filter((k) => !d.notes[k] && !GDT_NOTES[k])).toEqual([]);
      expect(Object.keys(d.notes).filter((k) => !keys.includes(k))).toEqual([]);
      expect(svg).toContain(`MD-RV-00${i + 1}`);
    });
  });
});
