/**
 * Writes a model pack (src/three/partsPack.ts) from built parts. Runs in a browser page of the dev server, opened by
 * scripts/bake-model.mjs: the textures are drawn on canvases. Never part of the app itself.
 */
import * as THREE from 'three';
import { MeshoptEncoder } from 'meshoptimizer';
import { usesUv } from '../src/three/bundle';
import { studioMaterial } from '../src/three/partCopies';
import { MATERIALS, PACK_MAGIC, PACK_VERSION, packValue, type PackAttribute, type PackGeometry, type PackHeader, type PackNode, type View } from '../src/three/partsPack';

export type PictureWriter = (tex: THREE.Texture) => Promise<{ bytes: Uint8Array; mime: string }>;

/** The picture of a texture as WebP. */
export const browserPicture: PictureWriter = async (tex) => {
  const img = tex.image as (CanvasImageSource & { width: number; height: number; data?: ArrayLike<number> }) | null;
  if (!img) throw new Error(`texture ${tex.name || tex.uuid} has no picture`);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  if (img.data && !(img instanceof HTMLElement)) {
    const out = ctx.createImageData(img.width, img.height);
    const n = img.data.length / (img.width * img.height);
    for (let i = 0; i < img.width * img.height; i++) for (let c = 0; c < 4; c++) out.data[4 * i + c] = c < n ? img.data[n * i + c] : 255;
    ctx.putImageData(out, 0, 0);
  } else ctx.drawImage(img, 0, 0);
  // Lossless when that is small anyway; else near enough (see-through edges stay exact in WebP).
  const encode = (q: number): Promise<Blob | null> => new Promise((r) => canvas.toBlob(r, 'image/webp', q));
  const exact = await encode(1);
  const blob = exact && exact.size < 40_000 ? exact : await encode(0.93);
  if (!blob) throw new Error('no WebP');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: blob.type };
};

const TEXTURE_PROPS = ['name', 'mapping', 'channel', 'wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'offset', 'repeat', 'center', 'rotation', 'matrixAutoUpdate', 'generateMipmaps', 'premultiplyAlpha', 'flipY', 'colorSpace'] as const;
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The triangles without those of no area (at the tip of a turned shape, say): nothing of them is ever drawn. */
function withoutFlat(index: Uint32Array, pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Uint32Array {
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const out: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(pos, index[i]);
    b.fromBufferAttribute(pos, index[i + 1]);
    c.fromBufferAttribute(pos, index[i + 2]);
    if (!a.equals(b) && !b.equals(c) && !c.equals(a)) out.push(index[i], index[i + 1], index[i + 2]);
  }
  return Uint32Array.from(out);
}

/** `step`: how finely positions are kept, in scene units (never finer than 16 bits over a mesh). */
export async function writePack(parts: Map<string, THREE.Object3D>, sources: string, picture: PictureWriter, step: number): Promise<Uint8Array> {
  await MeshoptEncoder.ready;
  /** Arrays one after another, each at a multiple of four bytes. */
  const store = (): { chunks: Uint8Array[]; size: number; put(b: Uint8Array): [number, number] } => ({
    chunks: [],
    size: 0,
    put(b) {
      const at = this.size;
      const pad = (4 - (b.length % 4)) % 4;
      this.chunks.push(b);
      if (pad) this.chunks.push(new Uint8Array(pad));
      this.size += b.length + pad;
      return [at, b.length];
    },
  });
  // The pictures lie first in the file: a phone decodes them while the shapes still come.
  const images = store();
  const shapes = store();
  const header: PackHeader = { sources, geometries: [], textures: [], materials: [], parts: {} };

  const geometryIds = new Map<THREE.BufferGeometry, number>();
  // Texture coordinates are kept only where one of the looks uses them.
  const mapped = new Set<THREE.BufferGeometry>();
  for (const p of parts.values())
    p.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && [m.material as THREE.Material, studioMaterial(m.material as THREE.Material)].some(usesUv)) mapped.add(m.geometry);
    });
  const geometry = (g: THREE.BufferGeometry): number => {
    const hit = geometryIds.get(g);
    if (hit !== undefined) return hit;
    const count = g.attributes.position.count;
    let index: Uint32Array = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: count }, (_, i) => i);
    if (index.length % 3 || g.morphAttributes.position || g.drawRange.start || Number.isFinite(g.drawRange.count)) throw new Error('a geometry the pack cannot hold');
    // Vertices in the order the triangles use them: smaller, and faster to draw. (Groups are for several materials.)
    index = withoutFlat(index, g.attributes.position);
    const [remap, used] = MeshoptEncoder.reorderMesh(index, true, true);
    const attributes: Record<string, PackAttribute> = {};
    for (const [name, a] of Object.entries(g.attributes)) {
      if (name.startsWith('uv') && !mapped.has(g)) continue;
      const at = (i: number, c: number): number => a.getComponent(i, c);
      const n = a.itemSize;
      const oct = name === 'normal';
      const stride = oct ? 8 : Math.ceil(n / 2) * 4;
      const words = stride / 2;
      const min: number[] = [];
      const levels: number[] = [];
      const range: number[] = [];
      let bytes: Uint8Array;
      if (oct) {
        const src = new Float32Array(used * 4);
        const v = new THREE.Vector3();
        for (let i = 0; i < count; i++) {
          const to = remap[i];
          if (to === 0xffffffff) continue;
          v.set(at(i, 0), at(i, 1), at(i, 2)).normalize();
          src.set([v.x, v.y, v.z, 0], to * 4);
        }
        bytes = MeshoptEncoder.encodeFilterOct(src, used, 8, 10);
      } else {
        const q = new Uint16Array(used * words);
        for (let c = 0; c < n; c++) {
          let lo = Infinity;
          let hi = -Infinity;
          for (let i = 0; i < count; i++) {
            lo = Math.min(lo, at(i, c));
            hi = Math.max(hi, at(i, c));
          }
          min.push(lo);
          range.push(hi - lo);
          const top = name === 'position' ? Math.min(65535, Math.max(1, Math.ceil((hi - lo) / step))) : 65535;
          levels.push(top);
          for (let i = 0; i < count; i++) {
            const to = remap[i];
            if (to !== 0xffffffff) q[to * words + c] = hi > lo ? Math.round(((at(i, c) - lo) / (hi - lo)) * top) : 0;
          }
        }
        bytes = new Uint8Array(q.buffer);
      }
      const view: View = [...shapes.put(MeshoptEncoder.encodeVertexBuffer(bytes, used, stride)), used, stride];
      attributes[name] = oct ? { view, size: n, oct } : { view, size: n, min, step: range.map((r, c) => r / levels[c]) };
    }
    const wide = used < 65535 ? 2 : 4;
    const ib = new Uint8Array((wide === 2 ? Uint16Array.from(index) : index).buffer);
    const out: PackGeometry = { attributes, index: [...shapes.put(MeshoptEncoder.encodeIndexBuffer(ib, index.length, wide)), index.length, wide], tags: packValue(g.userData) as Record<string, unknown> };
    header.geometries.push(out);
    geometryIds.set(g, header.geometries.length - 1);
    return header.geometries.length - 1;
  };

  const textureIds = new Map<THREE.Texture, number>();
  const pictures = new Map<unknown, [number, number, string]>(); // textures often show one picture differently
  const texture = async (t: THREE.Texture, canvas: boolean): Promise<number> => {
    const hit = textureIds.get(t);
    if (hit !== undefined) return hit;
    let image = pictures.get(t.source);
    if (!image) {
      const { bytes, mime } = await picture(t);
      image = [...images.put(bytes), mime];
      pictures.set(t.source, image);
    }
    const plain = new THREE.Texture() as unknown as Record<string, unknown>;
    const props: Record<string, unknown> = {};
    for (const k of TEXTURE_PROPS) if (!same(plain[k], t[k])) props[k] = packValue(t[k]);
    header.textures.push(canvas ? { image, canvas, props } : { image, props });
    textureIds.set(t, header.textures.length - 1);
    return header.textures.length - 1;
  };

  const materialIds = new Map<THREE.Material, number>();
  const material = async (m: THREE.Material, canvas: boolean): Promise<number> => {
    const hit = materialIds.get(m);
    if (hit !== undefined) return hit;
    if (!MATERIALS[m.type]) throw new Error(`material ${m.name || m.uuid}: ${m.type} cannot be kept`);
    const { liteOf, ...tags } = m.userData;
    const studio = liteOf ? await material(liteOf as THREE.Material, canvas) : undefined;
    if (Object.hasOwn(m, 'onBeforeCompile') && !tags.finish) throw new Error(`material ${m.name}: a shader of its own`);
    const plain = new MATERIALS[m.type]() as unknown as Record<string, unknown>;
    const props: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(m)) {
      if (['uuid', 'id', 'version', 'type', 'userData', '_listeners', 'defines'].includes(k) || typeof v === 'function') continue;
      if ((v as THREE.Texture | null)?.isTexture) props[k] = { $: 'texture', v: await texture(v as THREE.Texture, canvas) };
      else if (!same(plain[k], v)) props[k] = packValue(v);
    }
    header.materials.push({ type: m.type, props, tags: packValue(tags) as Record<string, unknown>, ...(studio === undefined ? {} : { studio }) });
    materialIds.set(m, header.materials.length - 1);
    return header.materials.length - 1;
  };

  const node = async (o: THREE.Object3D): Promise<PackNode> => {
    const mesh = o as THREE.InstancedMesh;
    if (!mesh.isMesh && !(o instanceof THREE.Group) && o.type !== 'Object3D') throw new Error(`${o.type} ${o.name}: the pack holds groups and meshes`);
    const out: PackNode = { kind: mesh.isInstancedMesh ? 'instanced' : mesh.isMesh ? 'mesh' : 'group' };
    if (o.name) out.name = o.name;
    if (!o.matrixAutoUpdate) out.matrix = o.matrix.toArray();
    else {
      const trs = [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()];
      if (!same(trs, [0, 0, 0, 0, 0, 0, 1, 1, 1, 1])) out.trs = trs;
    }
    if (!o.visible) out.hidden = true;
    if (o.renderOrder) out.order = o.renderOrder;
    const { canvas, ...tags } = o.userData;
    if (canvas || Object.keys(tags).length) out.tags = { ...(packValue(tags) as Record<string, unknown>), ...(canvas ? { canvas: true } : {}) };
    if (mesh.isMesh) {
      if (Array.isArray(mesh.material)) throw new Error(`${o.name}: several materials on one mesh`);
      out.geometry = geometry(mesh.geometry);
      out.material = await material(mesh.material, !!canvas);
      if (mesh.isInstancedMesh) {
        const m = new THREE.Matrix4();
        out.instances = Array.from({ length: mesh.count }, (_, i) => (mesh.getMatrixAt(i, m), m.toArray()));
      }
    }
    if (o.children.length) {
      out.children = [];
      for (const c of o.children) out.children.push(await node(c));
    }
    return out;
  };
  for (const [id, o] of parts) header.parts[id] = await node(o);
  for (const view of new Set(header.geometries.flatMap((g) => [g.index, ...Object.values(g.attributes).map((x) => x.view)]))) view[0] += images.size;

  let json = new TextEncoder().encode(JSON.stringify(header));
  if (json.length % 4) {
    const padded = new Uint8Array(json.length + 4 - (json.length % 4)).fill(32);
    padded.set(json);
    json = padded;
  }
  const out = new Uint8Array(12 + json.length + images.size + shapes.size);
  new Uint32Array(out.buffer, 0, 3).set([PACK_MAGIC, PACK_VERSION, json.length]);
  out.set(json, 12);
  let at = 12 + json.length;
  for (const c of [...images.chunks, ...shapes.chunks]) {
    out.set(c, at);
    at += c.length;
  }
  const zip = new Blob([out]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(zip).arrayBuffer());
}
