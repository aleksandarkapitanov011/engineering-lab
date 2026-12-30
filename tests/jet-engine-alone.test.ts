/** The detailed engine that the fighter jet's Model tab opens alone (Mechanism.closer). */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/mechanisms';
import { solveSpeeds } from '../src/core/kinematics';
import { catalogue, getMechanism } from '../src/core/registry';
import { fighterJet } from '../src/mechanisms/fighter-jet';
import { DRY, N1_MAX, N2_MAX, REHEAT } from '../src/mechanisms/fighter-jet/cycle';
import { PLATES, SETS, THROAT, places, stand } from '../src/mechanisms/jet-engine/nozzle';
import { poseNozzle, poseVanes, there } from '../src/mechanisms/jet-engine/motion';
import { S } from '../src/mechanisms/jet-engine/params';
import { ROWS, vanePlaces } from '../src/mechanisms/jet-engine/vanes';
import { createMaterialKit } from '../src/three/materials';
import { loosePieces } from './helpers/loosePieces';

const way = fighterJet.closer!.find((c) => c.mechanism.id === 'jet-engine')!;
const engine = way.mechanism;
const ctx = { materials: createMaterialKit() };
const built = new Map(engine.parts.map((p) => [p.id, p.build(ctx)]));

describe('the engine on its own', () => {
  it('is reached from the jet only, with a pack of its own', () => {
    expect(getMechanism(engine.id)).toBeUndefined();
    expect(engine.preload).toBeDefined();
    expect(catalogue().filter((m) => m.kind === 'mechanism' && m.closer).map((m) => m.id).sort()).toEqual(['fighter-jet', 'formula-car']);
    expect(catalogue().filter((m) => m.kind === 'mechanism' && m.closer?.some((c) => c.mechanism.id === engine.id)).map((m) => m.id)).toEqual(['fighter-jet']);
    expect(way.startRpm).toBeLessThanOrEqual(engine.maxInputRpm);
    // What the speed is set to when it opens is a speed at which the engine runs by itself.
    const speeds = solveSpeeds(engine.kinematics, way.startRpm!);
    for (const r of engine.readouts) expect(r.value(speeds)).toMatch(/\d/);
  });

  it('has parts with their own names and texts, on bodies that exist', () => {
    const bodies = new Set(engine.kinematics.bodies.map((b) => b.id));
    for (const key of ['id', 'bg', 'en'] as const) {
      const all = engine.parts.map((p) => (key === 'id' ? p.id : p.meta.name[key]));
      expect(new Set(all).size, key).toBe(all.length);
    }
    for (const p of engine.parts) {
      if (p.body) expect(bodies, p.id).toContain(p.body);
      expect(p.meta.func.bg.length, p.id).toBeGreaterThan(15);
      expect(p.meta.func.en!.length, p.id).toBeGreaterThan(15);
      expect(p.meta.dims.length, p.id).toBeGreaterThan(0);
      for (const d of p.meta.dims) expect(d.value, `${p.id}: ${d.label.en}`).not.toMatch(/NaN|undefined|Infinity/);
      expect(Math.hypot(...p.explode.offset), p.id).toBeGreaterThan(0);
      expect(new THREE.Box3().setFromObject(built.get(p.id)!).isEmpty(), p.id).toBe(false);
    }
    const ids = new Set(engine.parts.map((p) => p.id));
    for (const t of engine.toggles!) for (const id of t.parts) expect(ids, t.id).toContain(id);
  });

  it('turns as the engine in the jet does', () => {
    const [alone, inJet] = [solveSpeeds(engine.kinematics, N2_MAX), solveSpeeds(fighterJet.kinematics, N2_MAX)];
    expect(alone.get('low')).toBeCloseTo(N1_MAX);
    for (const b of ['low', 'tower', 'drive', 'generator', 'pump']) expect(Math.abs(alone.get(b)!)).toBeCloseTo(Math.abs(inJet.get(`${b}R`)!));
  });

  it('stays light: a phone draws it in one go', () => {
    let [triangles, meshes] = [0, 0];
    for (const o of built.values())
      o.traverse((c) => {
        const m = c as THREE.InstancedMesh;
        if (!m.isMesh) return;
        meshes += 1;
        triangles += ((m.geometry.index ?? m.geometry.attributes.position).count / 3) * (m.isInstancedMesh ? m.count : 1);
      });
    expect(triangles).toBeLessThan(510_000);
    expect(meshes).toBeLessThan(270);
  });

  // (A cable of the harness is held by the units it joins.)
  it.each(engine.parts.map((p) => p.id).filter((id) => id !== 'harness'))('no piece of %s floats', (id) => expect(loosePieces(built.get(id)!, S)).toEqual([]));
});

describe('variable nozzle', () => {
  it('has the throat the gas cycle asks for, with and without the afterburner', () => {
    const area = (r: number): number => (PLATES * Math.tan(Math.PI / PLATES) * r * r) / 1e6;
    expect(area(THROAT.closed)).toBeCloseTo(DRY.throat, 4);
    expect(area(THROAT.open)).toBeCloseTo(REHEAT.throat, 4);
    expect(stand(0).throat).toBeCloseTo(THROAT.closed);
    expect(stand(1).throat).toBeCloseTo(THROAT.open);
  });

  it('keeps the links as long as they are and the plates on their hinges', () => {
    const link = (o: number): number => {
      const { ring, eye } = stand(o);
      return Math.hypot(386 - eye.r, ring - eye.z);
    };
    for (const o of [0.2, 0.5, 0.8, 1]) {
      expect(link(o)).toBeCloseTo(link(0), 6);
      // The rear edge of an inner plate is where the exit plate hangs.
      const edge = new THREE.Vector3(0, 0, -400).applyMatrix4(places('innerPlate', o)[0]);
      const hinge = new THREE.Vector3().applyMatrix4(places('exitPlate', o)[0]);
      expect(edge.distanceTo(hinge)).toBeLessThan(0.01);
    }
  });

  it('goes out and back in the motion, and leaves the rest pose as it was', () => {
    expect([there(0), there(4), there(9)]).toEqual([0, 1, 0]);
    const part = (id: string): THREE.Object3D | undefined => built.get(id);
    const all = (): number[] => [...SETS.map(String), ...ROWS.map((_, i) => `vanes${i}`)].flatMap((n) => [...built.values()].flatMap((o) => [...((o.getObjectByName(n) as THREE.InstancedMesh | undefined)?.instanceMatrix.array ?? [])]));
    const rest = all();
    expect(rest.length).toBe(16 * (SETS.length * PLATES + ROWS.reduce((a, r) => a + r.n, 0)));
    poseNozzle(1, part);
    poseVanes(1, part);
    expect(all()).not.toEqual(rest);
    poseNozzle(0, part);
    poseVanes(0, part);
    expect(all()).toEqual(rest);
  });

  it('turns every vane of a row about its own spindle', () => {
    ROWS.forEach((r, i) => {
      const [a, b] = [vanePlaces(i, 0), vanePlaces(i, 1)];
      a.forEach((m, k) => {
        const tip = (x: THREE.Matrix4): THREE.Vector3 => new THREE.Vector3(0, r.r, 0).applyMatrix4(x);
        expect(tip(m).distanceTo(tip(b[k]))).toBeLessThan(1e-6);
      });
    });
  });
});
