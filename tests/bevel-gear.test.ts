import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bevelGearPair } from '../src/mechanisms/bevel-gear';
import { B, DE1, DE2, DELTA1, DELTA2, I, RE, SHAFT1, SHAFT2, Z1, Z2 } from '../src/mechanisms/bevel-gear/params';
import { computeBevel, DM1, P_MESH } from '../src/mechanisms/bevel-gear/forces';
import { ZV1 } from '../src/mechanisms/bevel-gear/closeup';
import { analyseBevelMount } from '../src/mechanisms/bevel-gear/mounting';
import { DEFAULT_LAYOUT, layoutFor } from '../src/mechanisms/bevel-gear/layout';
import { solveSpeeds, transmissionRatio } from '../src/core/kinematics';
import { AssemblyEngine, validateSteps } from '../src/core/assembly';
import { createMaterialKit } from '../src/three/materials';
import { MechanismScene } from '../src/three/mechanismScene';

describe('bevel gear pair: geometry', () => {
  it('cones: δ₁ + δ₂ = 90°, one cone distance for both gears, b ≤ Rₑ/3', () => {
    expect(DELTA1 + DELTA2).toBeCloseTo(Math.PI / 2, 12);
    expect(DE1 / (2 * Math.sin(DELTA1))).toBeCloseTo(RE, 9);
    expect(DE2 / (2 * Math.sin(DELTA2))).toBeCloseTo(RE, 9);
    expect(B).toBeLessThanOrEqual(RE / 3);
  });

  it('the pinion has fewer than 17 teeth but its virtual gear does not undercut', () => {
    expect(Z1).toBeLessThan(17);
    expect(ZV1).toBeGreaterThanOrEqual(17);
  });

  it('every bearing has a way on: diameters step down towards the outer end, segments are contiguous', () => {
    const fromB1 = SHAFT1.filter(([z0]) => z0 >= 60).map(([, , d]) => d);
    expect(fromB1.every((d, i) => i === 0 || d <= fromB1[i - 1])).toBe(true);
    const fromA2 = SHAFT2.filter(([z0]) => z0 >= 49).map(([, , d]) => d);
    expect(fromA2.every((d, i) => i === 0 || d <= fromA2[i - 1])).toBe(true);
    for (const s of [SHAFT1, SHAFT2]) for (let i = 1; i < s.length; i++) expect(s[i][0]).toBe(s[i - 1][1]);
  });

  it('every part builds, the scene has a sensible size and the gears sit at the apex', () => {
    const kit = createMaterialKit();
    for (const p of bevelGearPair.parts) expect(() => p.build({ materials: kit })).not.toThrow();
    const scene = new MechanismScene(bevelGearPair);
    scene.root.updateMatrixWorld(true);
    const r = scene.boundingSphere().radius;
    expect(r).toBeGreaterThan(80);
    expect(r).toBeLessThan(250);
    const g2 = new THREE.Box3().setFromObject(scene.parts.get('gear2')!.wrapper);
    expect(g2.min.z).toBeGreaterThan(10); // the teeth face the apex, clear of it
    expect(g2.max.x).toBeGreaterThan(DE2 / 2 - 2);
    // Nothing of shaft 2 reaches the pinion: it starts beyond the pinion tips.
    const sh2 = new THREE.Box3().setFromObject(scene.parts.get('shaft2')!.wrapper);
    expect(sh2.min.z).toBeGreaterThan(10);
  });
});

describe('bevel gear pair: kinematics and assembly', () => {
  it('turns the output 2,5 times slower', () => {
    const v = solveSpeeds(bevelGearPair.kinematics, 1000);
    expect(Math.abs(v.get('s2')!)).toBeCloseTo(1000 / I, 9);
    expect(transmissionRatio(bevelGearPair.kinematics)).toBeCloseTo(Z2 / Z1, 9);
  });

  it('the assembly steps are valid and the game can be finished', () => {
    const fixed = bevelGearPair.parts.filter((p) => p.fixed).map((p) => p.id);
    expect(validateSteps(bevelGearPair.assembly.steps, fixed)).toEqual([]);
    const ids = new Set(bevelGearPair.parts.map((p) => p.id));
    for (const s of bevelGearPair.assembly.steps) expect(ids.has(s.partId)).toBe(true);
    const e = new AssemblyEngine(bevelGearPair.assembly.steps, fixed);
    // The bearing next to the pinion has to go on before the rear one.
    expect(e.canInstall('brg1A')).toBe(false);
    for (let guard = 0; guard < 20 && e.available().length; guard++) e.tryInstall(e.available()[0]);
    expect(e.isComplete()).toBe(true);
  });
});

describe('bevel gear pair: forces', () => {
  const r = computeBevel({ P: 0.75, n1: 1400, KA: 1.25 });

  it('Ft = 2M₁/dₘ₁, and at Σ = 90° the axial force of one gear is the radial force of the other', () => {
    expect(r.Ft).toBeCloseTo((2 * r.M1) / DM1, 9);
    expect(r.Fa1).toBeCloseTo(r.Ft * Math.tan((20 * Math.PI) / 180) * Math.sin(DELTA1), 9);
    expect(r.parts.a[0]).toBeLessThan(0); // pinion pushed away from the apex (−x)
  });

  it('each shaft is in equilibrium: reactions balance the tooth force', () => {
    for (const [id, F] of [
      ['s1', r.onPinion],
      ['s2', r.onPinion.map((v) => -v)],
    ] as const) {
      const s = r.shafts[id];
      const u = id === 's1' ? [-1, 0, 0] : [0, 0, 1];
      for (let k = 0; k < 3; k++) expect(F[k] + s.A.R[k] + s.B.R[k] + u[k] * s.axial).toBeCloseTo(0, 6);
    }
  });

  it('the overhung pinion loads the bearing next to it more than the whole tooth force', () => {
    const tooth = Math.hypot(...r.onPinion);
    expect(r.shafts.s1.A.Fr).toBeGreaterThan(tooth);
    expect(P_MESH[2]).toBeGreaterThan(0);
  });
});

describe('bevel gear pair: mounting', () => {
  it('correct shims centre the pattern; a gear moved in sends it to the toe, moved out to the heel', () => {
    const Fn = 400;
    const ok = analyseBevelMount(0, 0, Fn);
    const deep = analyseBevelMount(-0.15, 0, Fn);
    const far = analyseBevelMount(0, 0.25, Fn);
    const mid = RE - B / 2;
    expect(Math.abs(ok.Rc - mid)).toBeLessThan(0.5);
    expect(deep.Rc).toBeLessThan(ok.Rc);
    expect(far.Rc).toBeGreaterThan(ok.Rc);
    expect(deep.jn).toBeLessThan(ok.jn);
  });
});

describe('bevel gear pair: lab', () => {
  const lab = bevelGearPair.lab!;
  const defaults = Object.fromEntries(lab.params.map((p) => [p.id, p.default]));

  it('the default layout is exactly the model of the drawings', () => {
    expect(DEFAULT_LAYOUT.shaft1).toEqual(SHAFT1);
    expect(DEFAULT_LAYOUT.shaft2).toEqual(SHAFT2);
    expect(DEFAULT_LAYOUT.axisY).toBe(70);
    expect(DEFAULT_LAYOUT.re).toBeCloseTo(RE, 9);
  });

  it('every preset builds a model whose shafts still meet at the apex and are contiguous', () => {
    const kit = createMaterialKit();
    for (const pr of lab.presets) {
      const r = lab.evaluate({ ...defaults, ...pr.values });
      for (const p of r.mechanism.parts) expect(() => p.build({ materials: kit })).not.toThrow();
      for (const b of r.mechanism.kinematics.bodies) expect(b.origin[0]).toBe(0);
      const lay = layoutFor({ m: pr.values.m, z1: pr.values.z1, z2: pr.values.z2, b: pr.values.b });
      for (const s of [lay.shaft1, lay.shaft2]) for (let i = 1; i < s.length; i++) expect(s[i][0]).toBeCloseTo(s[i - 1][1], 9);
      // The pinion core starts in front of the toe and the bearings stay behind the gear.
      expect(lay.shaft1[0][0]).toBeLessThan(lay.toe1);
      expect(lay.brg1B - 6).toBeGreaterThan(lay.back1);
    }
  });

  it('the checks react: standard is fine, z₁ = 10 undercuts, a wide face is flagged, a small gear has no room for the bore', () => {
    const levels = (vals: Record<string, number>): string[] => lab.evaluate({ ...defaults, ...vals }).warnings.map((w) => w.level);
    expect(levels({})).toContain('ok');
    expect(levels({ z1: 10 })).toContain('error');
    expect(levels({ b: 26 })).toContain('error');
    expect(levels({ m: 2, z1: 16, z2: 24, b: 12 })).toContain('error');
  });

  it('forces of a lab design follow its geometry', () => {
    const lay = layoutFor({ m: 3, z1: 26, z2: 26, b: 18 });
    const r = computeBevel({ P: 1, n1: 1000, KA: 1 }, lay);
    expect(Math.abs(r.n2)).toBeCloseTo(1000, 6); // i = 1
    expect(r.Fa1).toBeCloseTo(r.Fr1, 6); // δ = 45°
  });
});
