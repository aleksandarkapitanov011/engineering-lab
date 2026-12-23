/** The stress view on the model (MechanismScene.paintStress): its colours, and that it leaves the parts as they were. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { spurGear } from '../src/mechanisms/spur-gear';
import { srgbToLinear } from '../src/three/colormap';
import { MechanismScene, type StressColour } from '../src/three/mechanismScene';

type Field = StressColour;
const only = (id: string, f: Field): Map<string, Field> => new Map([[id, f]]);

describe('the stress view', () => {
  let scene: MechanismScene;
  const all = (): THREE.Mesh[] => [...scene.parts.values()].flatMap((p) => p.meshes);
  const looks = () => all().map((m) => ({ geometry: m.geometry, material: m.material, version: (m.material as THREE.Material).version, opacity: (m.material as THREE.Material).opacity }));
  const colour = (id: string): number[] => [...scene.parts.get(id)!.meshes[0].geometry.getAttribute('color').array.slice(0, 3)];
  beforeAll(() => void (scene = new MechanismScene(spurGear)));
  afterAll(() => scene.dispose());

  it('colours the part of the field, fades the rest, and puts everything back untouched', async () => {
    const before = looks();
    expect(await scene.paintStress(only('pinion', () => [1, 0.5, 0]))).toBe(true);
    expect(colour('pinion')).toEqual([1, Math.fround(srgbToLinear(0.5)), 0]);
    for (const [id, p] of scene.parts)
      for (const m of p.meshes) {
        const mat = m.material as THREE.MeshStandardMaterial;
        if (id === 'pinion') expect(mat.vertexColors && mat.opacity === 1).toBe(true);
        else expect(mat.transparent && mat.opacity <= 0.12).toBe(true);
      }
    await scene.paintStress(null);
    // The same materials, not marked for another compilation.
    looks().forEach((now, i) => {
      expect(now.material).toBe(before[i].material);
      expect(now.geometry).toBe(before[i].geometry);
      expect([now.version, now.opacity]).toEqual([before[i].version, before[i].opacity]);
    });
  });

  it('a newer painting, or closing the view, stops the one under way', async () => {
    const first = scene.paintStress(only('pinion', () => [1, 0, 0]));
    const second = scene.paintStress(only('pinion', () => [0, 0, 1]));
    expect([await first, await second]).toEqual([false, true]);
    expect(colour('pinion')).toEqual([0, 0, 1]);
    const third = scene.paintStress(only('pinion', () => [0, 1, 0]));
    void scene.paintStress(null);
    expect(await third).toBe(false);
    expect((scene.parts.get('pinion')!.meshes[0].material as THREE.MeshStandardMaterial).vertexColors).toBe(false);
  });

  it('draws the places left out of an analysis see-through, and finds the sphere round the others', async () => {
    const alpha = (): number[] => [...scene.parts.get('pinion')!.meshes[0].geometry.getAttribute('color').array].filter((_, i) => i % 4 === 3);
    await scene.paintStress(only('pinion', (p) => (p[2] > 0 ? [1, 0, 0] : [0.4, 0.4, 0.4, 0.25])));
    expect(new Set(alpha())).toEqual(new Set([1, 0.25]));
    await scene.paintStress(null);
    const whole = scene.fieldSphere(new Map([['pinion', () => 1]]))!;
    const part = scene.fieldSphere(new Map([['pinion', (p: [number, number, number]) => (p[0] > 0 && p[1] > 0 ? 1 : 0)]]))!;
    expect(part.radius).toBeLessThan(0.9 * whole.radius);
    expect(whole.radius).toBeLessThan(1.05 * scene.boundingSphere(['pinion']).radius);
    expect(scene.fieldSphere(new Map([['pinion', () => 0]]))).toBeNull();
  });

  it('is cut by the section plane when that is switched on meanwhile', async () => {
    await scene.paintStress(only('pinion', () => [1, 0, 0]));
    const planes = () => all().map((m) => (m.material as THREE.Material).clippingPlanes?.length ?? 0);
    scene.setSection(true);
    expect(new Set(planes())).toEqual(new Set([1]));
    expect(colour('pinion')).toEqual([1, 0, 0]);
    scene.setSection(false);
    expect(new Set(planes())).toEqual(new Set([0]));
    await scene.paintStress(null);
  });
});
