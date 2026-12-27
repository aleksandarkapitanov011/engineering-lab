/** Finished models (public/models/*.pack): what is written is what is read, and the shipped file is up to date. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/mechanisms';
import { catalogue } from '../src/core/registry';
import type { Mechanism } from '../src/core/types';
import { PACKS, modulesOf, sourcesHash } from '../scripts/model-sources.mjs';
import { writePack } from '../scripts/packWriter';
import { setLang } from '../src/i18n';
import { shippedPicture, trayPicture, viewPicture } from '../src/three/shipped';
import { FINISHES, withFinish } from '../src/three/finish';
import { decodeShape, decoderReady } from '../src/three/packShapes';
import { streamPack, type FromPackWorker } from '../src/three/packWorker';
import { readHeader, readPack, unzip } from '../src/three/partsPack';
import { onPicture, pictureReady } from '../src/three/pictures';

/** A mechanism of the catalogue, or the detailed model that one of them opens. */
const packedMechanism = (id: string): Mechanism =>
  catalogue()
    .flatMap((m) => (m.kind === 'mechanism' ? [m, ...(m.closer ?? []).map((c) => c.mechanism)] : []))
    .find((m) => m.id === id)!;
const noPicture = (): never => {
  throw new Error('no textures here');
};
/** A download that comes in pieces of `n` bytes. */
const slowly = (b: Uint8Array, n: number): Response => {
  let at = 0;
  const body = new ReadableStream<Uint8Array>({ pull: (c) => (at < b.length ? c.enqueue(b.slice(at, (at += n))) : c.close()) });
  return new Response(body as ReadableStream<Uint8Array<ArrayBuffer>>, { headers: { 'content-length': String(b.length) } });
};
const buffer = (b: Uint8Array): ArrayBuffer => b.slice().buffer as ArrayBuffer;
const pack = async (o: THREE.Object3D): Promise<THREE.Object3D> => (await readPack(buffer(await writePack(new Map([['p', o]]), 'x', noPicture, 0.001)))).get('p')!;

describe('model pack', () => {
  it('gives the same objects back', async () => {
    const mat = withFinish(new THREE.MeshStandardMaterial({ name: 'steel', color: '#8090a0', roughness: 0.3, metalness: 1, side: THREE.DoubleSide }), FINISHES.carbon, 2);
    mat.userData.glow = new THREE.Color('#ff2200');
    // The studio material the light one was made from comes along.
    mat.userData.liteOf = withFinish(new THREE.MeshPhysicalMaterial({ name: 'steel', clearcoat: 0.7, anisotropy: 0.4 }), FINISHES.gear, 3);
    const root = new THREE.Group();
    const valve = new THREE.Mesh(new THREE.SphereGeometry(2, 24, 16), mat);
    valve.name = 'valve0';
    valve.position.set(1, 2, 3);
    valve.rotation.set(0.1, 0.2, 0.3);
    valve.userData.rest = new THREE.Vector3(4, 5, 6);
    valve.renderOrder = 3;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }));
    rim.matrixAutoUpdate = false;
    rim.matrix.makeTranslation(7, 8, 9);
    rim.visible = false;
    const links = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, 2);
    links.setMatrixAt(1, new THREE.Matrix4().makeTranslation(0, 5, 0));
    root.add(valve, rim, links);

    const out = await pack(root);
    const [v, r, l] = out.children as [THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>, THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>, THREE.InstancedMesh];
    expect(v.name).toBe('valve0');
    expect(v.position.toArray()).toEqual([1, 2, 3]);
    expect(v.quaternion.angleTo(valve.quaternion)).toBeLessThan(1e-6);
    expect(v.userData.rest).toEqual(new THREE.Vector3(4, 5, 6));
    expect(v.renderOrder).toBe(3);
    expect(v.material.name).toBe('steel');
    expect(v.material.color.getHexString()).toBe('8090a0');
    expect([v.material.roughness, v.material.metalness, v.material.side]).toEqual([0.3, 1, THREE.DoubleSide]);
    expect(v.material.userData.glow).toBeInstanceOf(THREE.Color);
    const studio = v.material.userData.liteOf as THREE.MeshPhysicalMaterial;
    expect([studio.type, studio.clearcoat, studio.anisotropy]).toEqual(['MeshPhysicalMaterial', 0.7, 0.4]);
    expect(studio.customProgramCacheKey()).toBe((mat.userData.liteOf as THREE.Material).customProgramCacheKey());
    expect(v.material.customProgramCacheKey()).toBe(mat.customProgramCacheKey());
    expect(l.material).toBe(v.material); // still shared
    expect([r.visible, r.matrixAutoUpdate, r.matrix.elements[12], r.material.opacity, r.material.depthWrite]).toEqual([false, false, 7, 0.4, false]);
    expect(l.count).toBe(2);
    expect(l.instanceMatrix.array[16 + 13]).toBe(5);

    // The surface: every vertex on the sphere, normals pointing out, no area lost.
    const { position: p, normal: n } = v.geometry.attributes;
    for (let i = 0; i < p.count; i++) {
      const at = new THREE.Vector3().fromBufferAttribute(p, i);
      const out = new THREE.Vector3().fromBufferAttribute(n, i);
      expect(Math.abs(at.length() - 2)).toBeLessThan(0.002);
      expect(out.dot(at.normalize())).toBeGreaterThan(0.999);
    }
    expect(v.geometry.index!.count).toBe(valve.geometry.index!.count);
  });

  it('is read the same piece by piece, as it comes', async () => {
    const root = new THREE.Group().add(new THREE.Mesh(new THREE.SphereGeometry(2, 24, 16), new THREE.MeshStandardMaterial()), new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3), new THREE.MeshStandardMaterial()));
    const zipped = await writePack(new Map([['p', root]]), 'x', noPicture, 0.001);
    const { header, bin } = readHeader(await unzip(buffer(zipped)));
    await decoderReady;
    const whole = header.geometries.map((g) => decodeShape(g, bin));
    for (const file of [zipped, new Uint8Array(await unzip(buffer(zipped)))]) {
      const heard: FromPackWorker[] = [];
      await streamPack(slowly(file, 100), (m) => heard.push(m));
      const shapes = heard.flatMap((m) => (m.kind === 'shapes' ? m.shapes : []));
      expect(shapes).toEqual(whole);
      expect(heard.filter((m) => m.kind === 'progress').at(-1)).toEqual({ kind: 'progress', loaded: file.length, total: file.length });
      expect(heard.findIndex((m) => m.kind === 'header')).toBeLessThan(heard.findIndex((m) => m.kind === 'shapes'));
      expect(heard.at(-1)).toEqual({ kind: 'done' });
    }
    const plain = new Uint8Array(await unzip(buffer(zipped)));
    await expect(streamPack(slowly(plain.slice(0, -200), 100), () => undefined)).rejects.toThrow('cut short');
    await expect(streamPack(slowly(new Uint8Array(400), 100), () => undefined)).rejects.toThrow('not a model pack');
    await expect(streamPack(new Response('', { status: 404 }), () => undefined)).rejects.toThrow('404');
  });

  it('refuses what it cannot hold', async () => {
    await expect(pack(new THREE.Group().add(new THREE.Line()))).rejects.toThrow('groups and meshes');
    await expect(pack(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshToonMaterial()))).rejects.toThrow('cannot be kept');
  });
});

describe('shipped models', () => {
  for (const id of Object.keys(PACKS)) {
    it(`${id}.pack holds every part and is made from the code as it is now`, async () => {
      const { header } = readHeader(await unzip(buffer(readFileSync(`public/models/${id}.pack`))));
      expect(Object.keys(header.parts).sort()).toEqual(packedMechanism(id).parts.map((p) => p.id).sort());
      expect(header.sources, `the model's code has changed: run "node scripts/bake-model.mjs ${id}"`).toBe(sourcesHash(id));
    });
  }

  it('come with the pictures of their other pages', () => {
    for (const id of Object.keys(PACKS)) {
      const mech = packedMechanism(id);
      const missing = mech.assembly.steps.filter((s) => !shippedPicture(trayPicture(id, s.partId))).map((s) => s.partId);
      let views = 0;
      for (const l of ['bg', 'en'] as const) {
        setLang(l);
        for (const d of mech.drawings)
          for (const m of d.render().matchAll(/data-view3d="([^"]+)"/g)) {
            views++;
            if (!shippedPicture(viewPicture(`${id}:${m[1]}`))) missing.push(decodeURIComponent(m[1]).slice(0, 80));
          }
      }
      setLang('bg');
      if (mech.drawings.length) expect(views).toBeGreaterThan(0);
      expect(missing, `run "node scripts/bake-model.mjs ${id}"`).toEqual([]);
    }
  });

  it('follow every module the builders use', () => {
    const files = modulesOf([PACKS.superbike.parts]);
    for (const f of ['glb', 'engine', 'livery', 'tyres']) expect(files).toContain(`src/mechanisms/superbike/${f}.ts`);
  });
});

describe('pictures on their way', () => {
  it('reach whoever takes them, also those that came first', () => {
    const [a, b, c] = [new THREE.Texture(), new THREE.Texture(), new THREE.Texture()];
    const got: THREE.Texture[] = [];
    pictureReady(a);
    onPicture((t) => got.push(t));
    pictureReady(b);
    onPicture(null);
    expect(got).toEqual([a, b]);
    onPicture(null);
    onPicture((t) => got.push(t));
    pictureReady(c);
    onPicture(null);
    expect(got).toEqual([a, b, c]);
  });
});
