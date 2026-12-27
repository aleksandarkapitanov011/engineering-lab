/** Copies of a built part share what is heavy and own what a scene changes. */
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { builtPart, copyPart } from '../src/three/partCopies';
import { FINISHES, withFinish } from '../src/three/finish';
import { liten } from '../src/three/lite';
import type { Mechanism } from '../src/core/types';

const box = (): THREE.BufferGeometry => new THREE.BoxGeometry(1, 2, 3);

describe('copyPart', () => {
  it('shares geometry and textures, and gives each copy its own materials, tags and positions', () => {
    const map = new THREE.Texture();
    const mat = new THREE.MeshStandardMaterial({ color: '#336699', map });
    mat.userData = { glow: new THREE.Color('#ff0000'), noCap: true };
    const src = new THREE.Group();
    const valve = new THREE.Mesh(box(), mat);
    valve.name = 'valve0';
    valve.position.set(1, 2, 3);
    valve.userData.rest = new THREE.Vector3(1, 2, 3);
    const twin = new THREE.Mesh(box(), mat);
    src.add(valve, twin);

    const out = copyPart(src);
    const [v, t] = out.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[];
    expect(v.name).toBe('valve0');
    expect(v.geometry).toBe(valve.geometry);
    expect(v.material).not.toBe(mat);
    expect(t.material).toBe(v.material); // still one material for both
    expect(v.material.map).toBe(map);
    expect(v.material.userData.glow).toEqual(mat.userData.glow);
    expect(v.material.userData.glow).not.toBe(mat.userData.glow);
    expect(v.userData.rest).toBeInstanceOf(THREE.Vector3);
    v.position.x = 9;
    v.userData.rest.x = 9;
    v.material.color.set('#000000');
    expect(valve.position.x).toBe(1);
    expect(valve.userData.rest.x).toBe(1);
    expect(mat.color.getHexString()).toBe('336699');
  });

  it('copies the geometry of a mesh that bends, and the matrices of an instanced one', () => {
    const hose = new THREE.Mesh(box(), new THREE.MeshBasicMaterial());
    hose.userData.gives = true;
    const links = new THREE.InstancedMesh(box(), new THREE.MeshBasicMaterial(), 3);
    links.setMatrixAt(1, new THREE.Matrix4().makeTranslation(5, 0, 0));
    const out = copyPart(new THREE.Group().add(hose, links));
    const [h, l] = out.children as [THREE.Mesh, THREE.InstancedMesh];
    expect(h.geometry).not.toBe(hose.geometry);
    expect(Array.from(h.geometry.attributes.position.array)).toEqual(Array.from(hose.geometry.attributes.position.array));
    expect(l.geometry).toBe(links.geometry);
    expect(Array.from(l.instanceMatrix.array)).toEqual(Array.from(links.instanceMatrix.array));
    l.setMatrixAt(1, new THREE.Matrix4());
    expect(links.instanceMatrix.array[16 + 12]).toBe(5);
  });

  it('keeps an injected surface finish, and leaves linked objects in the tags alone', () => {
    const studio = new THREE.MeshPhysicalMaterial();
    const mat = withFinish(new THREE.MeshStandardMaterial(), FINISHES.carbon, 2);
    mat.userData.liteOf = studio;
    const m = copyPart(new THREE.Mesh(box(), mat)).material as THREE.MeshStandardMaterial;
    expect(m.onBeforeCompile).toBe(mat.onBeforeCompile);
    expect(m.customProgramCacheKey()).toBe(mat.customProgramCacheKey());
    expect(m.userData.liteOf).toBe(studio);
    expect(mat.userData.liteOf).toBe(studio); // the source is as it was
  });

  it('gives the studio look from the same shape', () => {
    const studio = withFinish(new THREE.MeshPhysicalMaterial({ clearcoat: 1 }), FINISHES.enamel);
    const root = new THREE.Group().add(new THREE.Mesh(box(), studio), new THREE.Mesh(box(), new THREE.MeshBasicMaterial()));
    liten(root, new Map());
    const [paint, plain] = root.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[];
    expect(paint.material.type).toBe('MeshStandardMaterial');
    const [p, q] = copyPart(root, new Map(), 'studio').children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>[];
    expect(p.geometry).toBe(paint.geometry);
    expect(p.material).not.toBe(studio);
    expect(p.material.clearcoat).toBe(1);
    expect(p.material.customProgramCacheKey()).toBe(studio.customProgramCacheKey());
    expect(q.material.type).toBe(plain.material.type);
  });
});

describe('builtPart', () => {
  it('builds each part once, and starts again for another mechanism', () => {
    const [a, b] = [{ id: 'a' }, { id: 'b' }] as unknown as Mechanism[];
    const build = vi.fn(() => new THREE.Group());
    const first = builtPart(a, 'x', build);
    expect(builtPart(a, 'x', build)).toBe(first);
    expect(build).toHaveBeenCalledTimes(1);
    builtPart(b, 'x', build);
    expect(builtPart(a, 'x', build)).not.toBe(first);
    expect(build).toHaveBeenCalledTimes(3);
  });
});
