import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { assembly } from '../src/mechanisms/superbike/assembly';
import { GENERATOR, STARTER, STARTER_GEARS, STARTER_STUD, STARTER_WHEEL, STARTER_WHEEL_RATE, driveGenerator, driveStarter, generator, starter, turnStarter } from '../src/mechanisms/superbike/electrics';
import { CRANK_SHAPE } from '../src/mechanisms/superbike/engine';
import { MAIN, M_PRIMARY } from '../src/mechanisms/superbike/gearbox';
import { STARTER_LEAD, SINGLES } from '../src/mechanisms/superbike/harnessRoutes';
import { PRIMARY, S } from '../src/mechanisms/superbike/params';
import { createMaterialKit } from '../src/three/materials';

const far = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);
/** The bounds of an object's child, in mm. */
const boxOf = (o: THREE.Object3D, name: string): THREE.Box3 => {
  o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o.getObjectByName(name)!, true);
  return new THREE.Box3(b.min.divideScalar(S), b.max.divideScalar(S));
};
const turnOf = (o: THREE.Object3D, name: string): number => o.getObjectByName(name)!.rotation.z;

describe('superbike generator', () => {
  it('fits on the end of the crank and inside the crankcase wall', () => {
    const g = generator(createMaterialKit());
    const rotor = boxOf(g, 'generator-rotor');
    expect(rotor.max.x).toBeCloseTo(GENERATOR.r, 0);
    expect(rotor.max.z).toBeLessThan(CRANK_SHAPE.journals[0][1]); // clear of the crank's web
    expect(rotor.min.z).toBeGreaterThan(CRANK_SHAPE.journals[0][0]);
    expect(boxOf(g, 'generator-stator').min.z).toBeGreaterThan(GENERATOR.wall - 0.5);
  });

  it('has its coils in three phases and as many north poles as south ones', () => {
    expect(GENERATOR.coils % 3).toBe(0);
    expect(GENERATOR.magnets % 2).toBe(0);
  });

  it('turns the magnets with the crank and leaves the coils still', () => {
    const g = generator(createMaterialKit());
    driveGenerator(g, 1.3);
    expect(turnOf(g, 'generator-rotor')).toBeCloseTo(1.3, 9);
    expect(turnOf(g, 'generator-stator')).toBe(0);
  });
});

describe('superbike starter', () => {
  it('sets each pair of its gears at the distance they mesh at', () => {
    const G = STARTER_GEARS;
    expect(far(MAIN, STARTER_WHEEL)).toBeCloseTo(((PRIMARY.z2 + G.outer) * M_PRIMARY) / 2, 3);
    expect(far(STARTER_WHEEL, STARTER)).toBeCloseTo(((G.inner + G.pinion) * G.module) / 2, 3);
    // The inner wheel lies beside the clutch's gear, and is too small to touch it anyway.
    expect((G.inner / 2 + 1) * G.module + (PRIMARY.z2 / 2 + 1) * M_PRIMARY).toBeLessThan(far(MAIN, STARTER_WHEEL) + 0.1);
  });

  it('keeps the wheel in step with the clutch while the motor stands (the freewheel)', () => {
    const s = starter(createMaterialKit());
    driveStarter(s, 0.6);
    expect(turnOf(s, 'starter-wheel')).toBeCloseTo((-0.6 * PRIMARY.z2) / STARTER_GEARS.outer, 9);
    expect(turnOf(s, 'starter-inner')).toBe(0);
    expect(turnOf(s, 'starter:pinion')).toBe(0);
  });

  it('turns the motor’s gear the way the clutch goes, and faster, when it starts the engine', () => {
    const s = starter(createMaterialKit());
    turnStarter(s, 0.6);
    expect(turnOf(s, 'starter-inner')).toBeCloseTo(0.6 * STARTER_WHEEL_RATE, 9);
    expect(turnOf(s, 'starter:pinion') / 0.6).toBeGreaterThan(3);
  });

  it('gets its cable: from the terminal on the crankcase to the stud on the motor', () => {
    const end = SINGLES.starter[SINGLES.starter.length - 1];
    expect(Math.hypot(...STARTER_LEAD[0].map((v, i) => v - end[i]))).toBeLessThan(16);
    const s = starter(createMaterialKit());
    const stud = boxOf(s, 'starter:stud').translate(new THREE.Vector3(MAIN.x, MAIN.y, 0));
    expect(stud.distanceToPoint(new THREE.Vector3(...STARTER_STUD))).toBeLessThan(0.1);
  });
});

describe('superbike generator and starter', () => {
  it('go in before the crankcase closes', () => {
    const at = (id: string): number => assembly.steps.findIndex((s) => s.partId === id);
    for (const id of ['generator', 'starter']) {
      expect(at(id)).toBeGreaterThan(0);
      expect(at(id)).toBeLessThan(at('engine'));
      expect(assembly.steps[at('engine')].requires).toContain(id);
    }
  });

  it('stay light enough for a phone', () => {
    const count = (o: THREE.Object3D): number => {
      let n = 0;
      o.traverse((m) => {
        const g = (m as THREE.Mesh).geometry;
        if (g) n += (g.index ? g.index.count : g.attributes.position.count) / 3;
      });
      return n;
    };
    expect(count(generator(createMaterialKit()))).toBeLessThan(32000);
    expect(count(starter(createMaterialKit()))).toBeLessThan(12000);
  });
});
