import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createMaterialKit as createCinematicKit } from '../src/three/materials';
import { hexBolt, threadedRod, greaseNipple } from '../src/three/geom';
import { MechanismScene } from '../src/three/mechanismScene';
import { spurGear } from '../src/mechanisms/spur-gear';

describe('glossy true-colour materials', () => {
  it('gives clean physically based materials: glossy enamel, metallic gears, polished metals', () => {
    const kit = createCinematicKit();
    const lacquer = kit.paint('#4f6878', 0.28, 0.58) as THREE.MeshPhysicalMaterial;
    const gear = kit.paint('#c4913f', 0.6, 0.38) as THREE.MeshStandardMaterial;
    expect(lacquer).toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(lacquer.clearcoat).toBeGreaterThan(0); // enamel with a clear coat
    expect(lacquer.color.getHexString()).toBe('4f6878'); // true colour, not darkened or bleached
    expect(gear.metalness).toBeGreaterThan(0.5);
    expect((kit.chrome() as THREE.MeshStandardMaterial).roughness).toBeLessThan(0.15);
  });

  it('a mechanism builds with the realistic kit and smoothed normals', () => {
    const s = new MechanismScene(spurGear, createCinematicKit(), true);
    const box = new THREE.Box3().setFromObject(s.root);
    expect(box.isEmpty()).toBe(false);
  });
});

describe('detail parts', () => {
  const size = (g: THREE.BufferGeometry): THREE.Vector3 => {
    g.computeBoundingBox();
    return g.boundingBox!.getSize(new THREE.Vector3());
  };
  it('a hex bolt fits where the plain hexagonal prism was (same height, corner radius)', () => {
    const s = size(hexBolt(2.4, 2.2));
    expect(s.y).toBeCloseTo(2.2, 5);
    expect(Math.max(s.x, s.z)).toBeLessThanOrEqual(2 * 2.4 * 1.1); // the washer is a little wider
  });
  it('a threaded rod and a grease nipple build', () => {
    expect(size(threadedRod(3, 6, 1.25)).y).toBeCloseTo(6, 5);
    expect(size(greaseNipple(1)).y).toBeGreaterThan(5);
  });
});
