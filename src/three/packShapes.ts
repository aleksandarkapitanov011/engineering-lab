/**
 * The shapes in a model pack (see partsPack.ts) turned back into plain arrays. Without three, so that the worker
 * (packWorker.ts) stays small.
 */
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export const PACK_MAGIC = 0x4b50444d; // "MDPK"
export const PACK_VERSION = 2;

/** [byte offset, byte length, count, stride] of a compressed array. */
export type View = [number, number, number, number];
export interface PackAttribute {
  view: View;
  size: number;
  /** Unit normals, stored as directions (octahedral). Anything else: whole steps up from min, per component. */
  oct?: true;
  min?: number[];
  step?: number[];
}
export interface PackGeometry {
  attributes: Record<string, PackAttribute>;
  index: View;
  tags: Record<string, unknown>;
}

/** A decoded shape: its arrays by attribute, and the corners of its triangles. */
export interface Shape {
  attributes: Record<string, Float32Array<ArrayBuffer>>;
  index: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>;
}

export const decoderReady: Promise<void> = MeshoptDecoder.ready;

/** `bin`: everything after the header. Wait for `decoderReady` first. */
export function decodeShape(g: PackGeometry, bin: Uint8Array): Shape {
  const attributes: Shape['attributes'] = {};
  const raw = ([at, length]: View): Uint8Array => bin.subarray(at, at + length);
  for (const [name, a] of Object.entries(g.attributes)) {
    const [, , count, stride] = a.view;
    const bytes = new Uint8Array(count * stride);
    MeshoptDecoder.decodeVertexBuffer(bytes, count, stride, raw(a.view), a.oct ? 'OCTAHEDRAL' : 'NONE');
    const from = a.oct ? new Int16Array(bytes.buffer) : new Uint16Array(bytes.buffer);
    const words = stride / 2;
    const to = new Float32Array(count * a.size);
    for (let c = 0; c < a.size; c++) {
      const min = a.oct ? 0 : a.min![c];
      const k = a.oct ? 1 / 32767 : a.step![c];
      for (let i = 0, p = c, q = c; i < count; i++, p += a.size, q += words) to[p] = min + from[q] * k;
    }
    attributes[name] = to;
  }
  const [, , count, stride] = g.index;
  const bytes = new Uint8Array(count * stride);
  MeshoptDecoder.decodeIndexBuffer(bytes, count, stride, raw(g.index));
  return { attributes, index: stride === 2 ? new Uint16Array(bytes.buffer) : new Uint32Array(bytes.buffer) };
}
