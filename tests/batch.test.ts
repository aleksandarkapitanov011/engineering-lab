/** Batches (src/three/batch.ts): like pieces are drawn together, and only while they look like the rest. */
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FINISHES, withFinish } from '../src/three/finish';
import { PartBatch, compileScene } from '../src/three/batch';
import { inSlices } from '../src/three/slices';

const shape = new THREE.BoxGeometry(1, 2, 3);
const steel = (o: THREE.MeshStandardMaterialParameters = {}): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> =>
  new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: '#888888', roughness: 0.4, metalness: 0.9, ...o }));

function setup(meshes: THREE.Mesh[]) {
  const scene = new THREE.Scene();
  scene.add(...meshes);
  const batch = new PartBatch(scene, meshes);
  const batched = scene.children.filter((o): o is THREE.BatchedMesh => (o as THREE.BatchedMesh).isBatchedMesh);
  /** What the renderer would see: which meshes draw themselves, and which pieces each batch draws. */
  const drawn = () => {
    scene.updateMatrixWorld();
    scene.onBeforeRender(null!, scene, null!, null!, null!, null!);
    const own = meshes.filter((m) => m.visible && m.layers.mask !== 0);
    const pieces = batched.map((b) => Array.from({ length: b.instanceCount }, (_, i) => b.getVisibleAt(i)).filter(Boolean).length);
    const look = batched.map((b) => (b.material as THREE.Material).opacity);
    scene.onAfterRender(null!, scene, null!, null!, null!, null!);
    return { own, pieces, look };
  };
  return { scene, batch, batched, drawn };
}

describe('PartBatch', () => {
  it('joins pieces that differ in colour, roughness and metalness, each in its place', () => {
    const [a, b, c] = [steel(), steel({ color: '#ff0000', roughness: 0.8, metalness: 0 }), steel({ side: THREE.DoubleSide })];
    b.position.set(4, 5, 6);
    const { batched, drawn } = setup([a, b, c]);
    expect(batched).toHaveLength(1);
    expect(drawn()).toEqual({ own: [c], pieces: [2], look: [1] });
    const at = new THREE.Matrix4();
    batched[0].getMatrixAt(1, at);
    expect(new THREE.Vector3().setFromMatrixPosition(at).toArray()).toEqual([4, 5, 6]);
    const color = new THREE.Vector4();
    batched[0].getColorAt(1, color);
    expect([color.x, color.y, color.z]).toEqual([1, 0, 0]);
    expect(Math.floor(color.w) / 1000).toBeCloseTo(0.8);
    expect((color.w % 1) - 0.25).toBeCloseTo(0); // metalness 0

    b.position.x = 9;
    b.material.color.set('#0000ff');
    drawn();
    batched[0].getMatrixAt(1, at);
    expect(at.elements[12]).toBe(9);
    batched[0].getColorAt(1, color);
    expect([color.x, color.z]).toEqual([0, 1]);
  });

  it('leaves alone a piece that is highlighted, painted, cut or swapped, and hides a hidden one', () => {
    const m = [steel(), steel(), steel(), steel(), steel(), steel(), steel()];
    const { drawn } = setup(m);
    m[0].material.emissive.set('#ff8800');
    m[1].material.vertexColors = true;
    m[2].material.clippingPlanes = [new THREE.Plane()];
    m[3].geometry = shape.clone();
    m[4].visible = false;
    expect(drawn()).toEqual({ own: [m[0], m[1], m[2], m[3]], pieces: [2], look: [1] });
  });

  it('fades as a whole when most pieces do (around a selected part), and comes back', () => {
    const m = [steel(), steel(), steel()];
    const { drawn, batched } = setup(m);
    const fade = (x: THREE.Mesh, on: boolean): void => void Object.assign(x.material, { transparent: on, opacity: on ? 0.14 : 1, depthWrite: !on });
    fade(m[1], true);
    fade(m[2], true);
    expect(drawn()).toEqual({ own: [m[0]], pieces: [2], look: [0.14] });
    expect((batched[0].material as THREE.Material).depthWrite).toBe(false);
    fade(m[1], false);
    fade(m[2], false);
    expect(drawn()).toEqual({ own: [], pieces: [3], look: [1] });
    expect((batched[0].material as THREE.Material).transparent).toBe(false);
  });

  it('is out of the way between renders, and gone when disposed', () => {
    const m = [steel(), steel()];
    const { scene, batch, batched, drawn } = setup(m);
    drawn();
    expect(m.every((x) => x.layers.mask === 1)).toBe(true);
    expect(batched[0].visible).toBe(false);
    batch.dispose();
    expect(scene.children).toEqual(m);
  });

  it('joins pieces of one surface finish, and keeps the finish', () => {
    const [a, b, c] = [steel(), steel({ color: '#ff0000' }), steel()];
    withFinish(a.material, FINISHES.gear);
    withFinish(b.material, FINISHES.gear);
    withFinish(c.material, FINISHES.cast);
    const { batched, drawn } = setup([a, b, c]);
    expect(drawn()).toEqual({ own: [c], pieces: [2], look: [1] });
    const shader = { uniforms: {} as Record<string, { value: THREE.Vector3 }>, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <normal_fragment_maps>' };
    (batched[0].material as THREE.Material).onBeforeCompile(shader as never, null!);
    expect(shader.vertexShader).toContain('vFinishPos');
    expect(shader.fragmentShader).toContain('finNoise(gp)');
    expect(shader.fragmentShader).toContain('vColor.a');
    expect(shader.uniforms.finSize.value.x).toBe(FINISHES.gear.grain);
  });

  it('never joins what bends, moves as instances or is glass', () => {
    const bent = [steel(), steel()];
    bent.forEach((x) => (x.userData.gives = true));
    const glass = [steel({ transparent: true, opacity: 0.4 }), steel({ transparent: true, opacity: 0.4 })];
    const links = [0, 1].map(() => new THREE.InstancedMesh(shape, new THREE.MeshStandardMaterial(), 2));
    expect(setup([...bent, ...glass, ...links]).batched).toHaveLength(0);
  });
});

describe('a batch with nothing to draw', () => {
  it('is left out, so that its shader and pictures are not loaded', () => {
    const m = [steel(), steel()];
    const { scene, batched } = setup(m);
    const seen = (): boolean => {
      scene.updateMatrixWorld();
      scene.onBeforeRender(null!, scene, null!, null!, null!, null!);
      const { visible } = batched[0];
      scene.onAfterRender(null!, scene, null!, null!, null!, null!);
      return visible;
    };
    expect(seen()).toBe(true);
    m.forEach((x) => (x.visible = false));
    expect(seen()).toBe(false);
    m[1].visible = true;
    expect(seen()).toBe(true);
  });
});

describe('compileScene', () => {
  /** A renderer that only notes what it is asked for. */
  const recorder = () => {
    let into: unknown = null;
    const compiled: THREE.Object3D[] = [];
    const compiledFor = new Set<unknown>();
    const pictures: THREE.Texture[] = [];
    let asked = 0;
    const renderer = {
      getRenderTarget: () => into,
      setRenderTarget: (t: unknown) => (into = t),
      compileAsync: (o: THREE.Object3D) => (o.traverse((x) => compiled.push(x)), compiledFor.add(into), Promise.resolve()),
      initTexture: (t: THREE.Texture) => pictures.push(t),
      info: { programs: [{ getUniforms: () => asked++ }] },
    } as unknown as THREE.WebGLRenderer;
    return { renderer, compiled, compiledFor, pictures, into: () => into, asked: () => asked };
  };
  const picture = (): THREE.Texture => {
    const t = new THREE.Texture({ width: 1, height: 1 } as unknown as HTMLImageElement);
    t.needsUpdate = true;
    return t;
  };

  it('compiles only what draws itself, and leaves the materials in place', async () => {
    const m = [steel(), steel(), steel({ side: THREE.DoubleSide })];
    const { scene } = setup(m);
    const mats = m.map((x) => x.material);
    const r = recorder();
    await compileScene(r.renderer, scene, new THREE.PerspectiveCamera());
    expect(m.map((x) => r.compiled.includes(x))).toEqual([false, false, true]);
    expect(m.map((x) => x.material)).toEqual(mats);
    expect(r.asked()).toBe(1);
    // What is drawn into a buffer first (the studio's bloom) needs shaders made for it.
    const target = {} as THREE.WebGLRenderTarget;
    const s = recorder();
    await compileScene(s.renderer, scene, new THREE.PerspectiveCamera(), target);
    expect([...s.compiledFor]).toEqual([target]);
    expect(s.into()).toBeNull();
  });

  it('takes what is shown first, with its pictures; hidden parts follow later', async () => {
    const [near, far] = [picture(), picture()];
    const shown = steel({ side: THREE.DoubleSide, map: near });
    const away = steel({ side: THREE.BackSide, map: far });
    const { scene } = setup([shown, away]);
    away.visible = false;
    const r = recorder();
    await compileScene(r.renderer, scene, new THREE.PerspectiveCamera());
    expect(r.compiled).toContain(shown);
    expect(r.compiled).not.toContain(away);
    expect(r.pictures).toEqual([near]);
    await vi.waitFor(() => expect(r.pictures).toEqual([near, far]));
    expect(r.compiled).toContain(away);
  });

  it('stops when the scene is gone', async () => {
    const { scene } = setup([steel({ side: THREE.DoubleSide, map: picture() })]);
    const r = recorder();
    await compileScene(r.renderer, scene, new THREE.PerspectiveCamera(), null, () => false);
    expect([r.compiled.length, r.pictures.length, r.asked()]).toEqual([0, 0, 0]);
  });
});

describe('inSlices', () => {
  it('does everything in order, with a turn for the browser after each stretch of work', async () => {
    const done: number[] = [];
    let turns = 0;
    const tick = setInterval(() => turns++, 0);
    await inSlices([1, 2, 3, 4], (n) => {
      done.push(n);
      for (const t = performance.now(); performance.now() - t < 6; );
    }, undefined, 5);
    clearInterval(tick);
    expect(done).toEqual([1, 2, 3, 4]);
    expect(turns).toBeGreaterThan(0);
  });
});
