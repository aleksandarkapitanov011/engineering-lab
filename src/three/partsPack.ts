/**
 * A finished mechanism in one file: every part exactly as the scene draws it (shaped, creased, welded, joined, in
 * the light look,
 * with the studio's materials beside), so a phone downloads the result instead of spending many seconds building it.
 *
 * Written by scripts/bake-model.mjs (scripts/packWriter.ts), read here. Layout: "MDPK", version, length of the
 * JSON, the JSON (objects, materials, textures, where each array lies), then the arrays: meshopt-compressed
 * vertices and indices, and the pictures as WebP. All of it gzipped (the server does not do it for such a file).
 */
import * as THREE from 'three';
import type { Mechanism } from '../core/types';
import { withFinish, type Finish } from './finish';
import { decodeShape, decoderReady, PACK_MAGIC, PACK_VERSION, type PackGeometry, type Shape } from './packShapes';
import type { FromPackWorker } from './packWorker';
import { keepParts } from './partCopies';
import { pictureReady } from './pictures';
import { inSlices } from './slices';

export { PACK_MAGIC, PACK_VERSION };

export type { PackAttribute, PackGeometry, View } from './packShapes';
export interface PackTexture {
  image: [number, number, string];
  /** The picture is drawn on while the model runs (a display): it comes as a canvas. */
  canvas?: true;
  props: Record<string, unknown>;
}
export interface PackMaterial {
  type: string;
  props: Record<string, unknown>;
  tags: Record<string, unknown>;
  /** The material of the studio look this light one stands for (its place in the list, always before it). */
  studio?: number;
}
export interface PackNode {
  kind: 'group' | 'mesh' | 'instanced';
  name?: string;
  /** Position, quaternion and scale; `matrix` instead where the object keeps its own matrix. */
  trs?: number[];
  matrix?: number[];
  hidden?: true;
  order?: number;
  tags?: Record<string, unknown>;
  geometry?: number;
  material?: number;
  instances?: number[][];
  children?: PackNode[];
}
export interface PackHeader {
  /** What it was made from (see scripts/bake-model.mjs): a test compares it with the sources. */
  sources: string;
  geometries: PackGeometry[];
  textures: PackTexture[];
  materials: PackMaterial[];
  parts: Record<string, PackNode>;
}

type Tagged = { $: string; v: unknown };
const isTagged = (v: unknown): v is Tagged => !!v && typeof v === 'object' && '$' in v;

/** Values JSON does not know, as { $: kind, v: numbers }. */
export function packValue(v: unknown): unknown {
  const o = v as { isColor?: true; isVector2?: true; isVector3?: true; isMatrix4?: true; r: number; g: number; b: number; toArray(): number[] };
  if (v === null || typeof v !== 'object') return v;
  if (o.isColor) return { $: 'color', v: [o.r, o.g, o.b] };
  if (o.isVector2) return { $: 'v2', v: o.toArray() };
  if (o.isVector3) return { $: 'v3', v: o.toArray() };
  if (o.isMatrix4) return { $: 'm4', v: o.toArray() };
  if (Array.isArray(v)) return v.map(packValue);
  if (Object.getPrototypeOf(v) !== Object.prototype) throw new Error(`cannot pack a ${v.constructor.name}`);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, packValue(x)]));
}

function unpackValue(v: unknown): unknown {
  if (isTagged(v)) {
    const n = v.v as number[];
    if (v.$ === 'color') return new THREE.Color().setRGB(n[0], n[1], n[2]);
    if (v.$ === 'v2') return new THREE.Vector2().fromArray(n);
    if (v.$ === 'v3') return new THREE.Vector3().fromArray(n);
    return new THREE.Matrix4().fromArray(n);
  }
  if (Array.isArray(v)) return v.map(unpackValue);
  if (v && typeof v === 'object') return unpackTags(v as Record<string, unknown>);
  return v;
}
const unpackTags = (tags: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(tags).map(([k, v]) => [k, unpackValue(v)]));

function makeGeometry(g: PackGeometry, shape: Shape): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(shape.attributes)) out.setAttribute(name, new THREE.BufferAttribute(a, g.attributes[name].size));
  out.setIndex(new THREE.BufferAttribute(shape.index, 1));
  out.userData = unpackTags(g.tags);
  return out;
}

/** The picture of a texture, decoded off the main thread where the browser can. */
async function readTexture(t: PackTexture, bytes: Uint8Array<ArrayBuffer>): Promise<THREE.Texture> {
  const blob = new Blob([bytes], { type: t.image[2] });
  const tex = new THREE.Texture();
  Object.assign(tex, unpackTags(t.props));
  if (!t.canvas && typeof createImageBitmap === 'function') {
    try {
      // (WebGL does not flip or convert an ImageBitmap itself: it has to come out ready.)
      tex.image = await createImageBitmap(blob, { imageOrientation: tex.flipY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      tex.flipY = false;
      tex.needsUpdate = true;
      return tex;
    } catch {
      /* an older Safari: the plain way */
    }
  }
  const img = new Image();
  const url = URL.createObjectURL(blob);
  img.src = url;
  try {
    await img.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
  if (t.canvas) {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d')!.drawImage(img, 0, 0);
    tex.image = canvas;
  } else tex.image = img;
  tex.needsUpdate = true;
  return tex;
}

export const MATERIALS = { MeshStandardMaterial: THREE.MeshStandardMaterial, MeshPhysicalMaterial: THREE.MeshPhysicalMaterial, MeshBasicMaterial: THREE.MeshBasicMaterial } as Record<string, new () => THREE.Material>;

function readMaterial(m: PackMaterial, textures: THREE.Texture[]): THREE.Material {
  const out = new MATERIALS[m.type]();
  const to = out as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(m.props)) to[k] = isTagged(v) && v.$ === 'texture' ? textures[v.v as number] : unpackValue(v);
  out.userData = unpackTags(m.tags);
  const f = out.userData.finish as { finish: Finish; scale: number } | undefined;
  if (f) withFinish(out as THREE.MeshStandardMaterial, f.finish, f.scale);
  return out;
}

function readNode(n: PackNode, geometries: THREE.BufferGeometry[], materials: THREE.Material[]): THREE.Object3D {
  let o: THREE.Object3D;
  if (n.kind === 'instanced') {
    const m = new THREE.InstancedMesh(geometries[n.geometry!], materials[n.material!], n.instances!.length);
    n.instances!.forEach((e, i) => m.setMatrixAt(i, new THREE.Matrix4().fromArray(e)));
    o = m;
  } else if (n.kind === 'mesh') {
    o = new THREE.Mesh(geometries[n.geometry!], materials[n.material!]);
  } else o = new THREE.Group();
  if (n.name) o.name = n.name;
  if (n.matrix) {
    o.matrixAutoUpdate = false;
    o.matrix.fromArray(n.matrix);
  } else if (n.trs) {
    o.position.fromArray(n.trs, 0);
    o.quaternion.fromArray(n.trs, 3);
    o.scale.fromArray(n.trs, 7);
  }
  if (n.hidden) o.visible = false;
  if (n.order) o.renderOrder = n.order;
  if (n.tags) {
    o.userData = unpackTags(n.tags);
    if (o.userData.canvas) o.userData.canvas = ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).map!.image;
  }
  for (const c of n.children ?? []) o.add(readNode(c, geometries, materials));
  return o;
}

/** The file unzipped (a server may have done it already). */
export async function unzip(file: ArrayBuffer): Promise<ArrayBuffer> {
  const [a, b] = new Uint8Array(file, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return file;
  return new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export function readHeader(data: ArrayBuffer): { header: PackHeader; bin: Uint8Array } {
  const head = new Uint32Array(data, 0, 3);
  if (head[0] !== PACK_MAGIC || head[1] !== PACK_VERSION) throw new Error('not a model pack of this version');
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 12, head[2]))) as PackHeader;
  return { header, bin: new Uint8Array(data, 12 + head[2]) };
}

/** Which pictures the light look shows; the studio's own ones can wait. */
function lightPictures(header: PackHeader): Set<number> {
  const studio = new Set(header.materials.map((m) => m.studio));
  const shown = header.materials.filter((_, i) => !studio.has(i)).flatMap((m) => Object.values(m.props));
  return new Set(shown.filter(isTagged).filter((v) => v.$ === 'texture').map((v) => v.v as number));
}

/** The parts put together from the decoded pieces. */
async function assemble(header: PackHeader, shapes: Shape[], pictures: Promise<THREE.Texture>[]): Promise<Map<string, THREE.Object3D>> {
  const textures = await Promise.all(pictures);
  const geometries = header.geometries.map((g, i) => makeGeometry(g, shapes[i]));
  const materials: THREE.Material[] = [];
  for (const m of header.materials) {
    const mat = readMaterial(m, textures);
    if (m.studio !== undefined) mat.userData.liteOf = materials[m.studio];
    materials.push(mat);
  }
  return new Map(Object.entries(header.parts).map(([id, n]) => [id, readNode(n, geometries, materials)]));
}

/** All the parts of a pack, by id, ready for partCopies. The page stays responsive meanwhile. */
export async function readPack(file: ArrayBuffer): Promise<Map<string, THREE.Object3D>> {
  await decoderReady;
  const { header, bin } = readHeader(await unzip(file));
  const pictures = header.textures.map((t) => readTexture(t, bin.slice(t.image[0], t.image[0] + t.image[1])));
  const shapes: Shape[] = [];
  await inSlices(header.geometries, (g) => shapes.push(decodeShape(g, bin)), undefined, 24);
  return assemble(header, shapes, pictures);
}

/**
 * The same in a worker, which decodes the pieces while the rest of the file still comes: the page has its hands free
 * to prepare the view meanwhile.
 */
function loadInWorker(url: string, onProgress?: Progress): Promise<Map<string, THREE.Object3D>> {
  return new Promise((done, fail) => {
    const worker = new Worker(new URL('./packWorker.ts', import.meta.url), { type: 'module' });
    const end = (): void => worker.terminate();
    let header: PackHeader | null = null;
    let light = new Set<number>();
    const shapes: Shape[] = [];
    const pictures: Promise<THREE.Texture>[] = [];
    worker.onerror = (e) => (end(), fail(new Error(e.message || 'the pack worker did not start')));
    worker.onmessage = ({ data: m }: MessageEvent<FromPackWorker>) => {
      if (m.kind === 'progress') onProgress?.(m.loaded, m.total);
      else if (m.kind === 'header') light = lightPictures((header = m.header));
      else if (m.kind === 'shapes') m.shapes.forEach((s, i) => (shapes[m.from + i] = s));
      else if (m.kind === 'picture') {
        const p = readTexture(header!.textures[m.at], m.bytes);
        const shown = light.has(m.at);
        p.then((t) => shown && pictureReady(t)).catch(() => undefined); // (a failure is heard in `assemble`)
        pictures[m.at] = p;
      } else {
        end();
        if (m.kind === 'done') assemble(header!, shapes, pictures).then(done, fail);
        else fail(new Error(m.message));
      }
    };
    worker.postMessage(new URL(url, location.href).href);
  });
}

/** Downloads a pack; `onProgress` hears the bytes so far and in all (0 when unknown). */
export async function loadPack(url: string, onProgress?: Progress): Promise<Map<string, THREE.Object3D>> {
  if (typeof Worker !== 'undefined') {
    try {
      return await loadInWorker(url, onProgress);
    } catch (e) {
      console.warn('the pack is read on the page', e);
    }
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const total = res.headers.get('content-encoding') ? 0 : Number(res.headers.get('content-length') ?? 0);
  if (!res.body) return readPack(await res.arrayBuffer());
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress?.(loaded, total);
  }
  const all = new Uint8Array(loaded);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.length;
  }
  return readPack(all.buffer);
}

type Progress = (loaded: number, total: number) => void;
/** The pack behind a `preload` made by `packed`. */
const urls = new WeakMap<object, string>();

/** The address of a mechanism's pack, or null when it has none. */
export const packUrl = (mech: Mechanism): string | null => (mech.preload && urls.get(mech.preload)) ?? null;

/**
 * `Mechanism.preload` for a mechanism with a pack: the finished parts are downloaded and kept, `raw` (what the
 * builders need) is not. Falls back to building when the pack cannot be had. While developing, the parts are always
 * built from the code; `?pack` in the address shows the file instead.
 */
export function packed(mech: () => Mechanism, url: string, raw: (p?: Progress) => Promise<void>): (p?: Progress) => Promise<void> {
  let loading: Promise<void> | null = null;
  const preload = (onProgress?: Progress): Promise<void> => {
    const useFile = !import.meta.env.DEV || new URLSearchParams(location.search).has('pack');
    if (!useFile) return raw(onProgress);
    loading ??= loadPack(url, onProgress)
      .then((parts) => keepParts(mech(), parts))
      .catch((e) => {
        console.warn('no finished model, building it', url, e);
        return raw(onProgress);
      })
      .catch((e) => {
        loading = null;
        throw e;
      });
    return loading;
  };
  urls.set(preload, url);
  return preload;
}
