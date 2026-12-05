import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createCinematicKit, grungeTexture } from '../src/three/cinematic';
import { MechanismScene } from '../src/three/mechanismScene';
import { spurGear } from '../src/mechanisms/spur-gear';

describe('cinematic mode', () => {
  it('the procedural grunge texture is tileable data (no files) and is made once', () => {
    const t = grungeTexture();
    expect(t.image.width).toBe(256);
    expect(t.wrapS).toBe(THREE.RepeatWrapping);
    expect(grungeTexture()).toBe(t);
  });

  it('the cinematic kit gives physically based materials with wear shaders', () => {
    const kit = createCinematicKit();
    const lacquer = kit.paint('#4f6878', 0.28, 0.58) as THREE.MeshPhysicalMaterial;
    const gear = kit.paint('#c4913f', 0.6, 0.38) as THREE.MeshPhysicalMaterial;
    expect(lacquer).toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(lacquer.clearcoat).toBe(1); // enamel
    expect(gear.metalness).toBeGreaterThan(0.5); // coated, oiled steel
    expect(typeof lacquer.onBeforeCompile).toBe('function');
    expect(kit.chrome().type).toBe('MeshPhysicalMaterial');
  });

  it('a mechanism builds with the cinematic kit', () => {
    const s = new MechanismScene(spurGear, createCinematicKit());
    const box = new THREE.Box3().setFromObject(s.root);
    expect(box.isEmpty()).toBe(false);
  });
});
