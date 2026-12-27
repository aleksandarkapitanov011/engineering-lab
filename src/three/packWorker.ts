/**
 * Downloads a model pack and decodes it as it comes, away from the page (partsPack.ts starts it with the address).
 * The shapes and the pictures are handed over without copying.
 */
import { decodeShape, decoderReady, PACK_MAGIC, PACK_VERSION, type Shape } from './packShapes';
import type { PackHeader } from './partsPack';

export type FromPackWorker =
  | { kind: 'progress'; loaded: number; total: number }
  | { kind: 'header'; header: PackHeader }
  | { kind: 'shapes'; from: number; shapes: Shape[] }
  | { kind: 'picture'; at: number; bytes: Uint8Array<ArrayBuffer> }
  | { kind: 'done' }
  | { kind: 'failed'; message: string };

type Post = (m: FromPackWorker, hand?: Transferable[]) => void;

/** The file as it comes, unzipped (a server may have done it already). */
async function* pieces(res: Response, heard: (loaded: number) => void): AsyncGenerator<Uint8Array> {
  const source = res.body!.getReader();
  let loaded = 0;
  const next = async (): Promise<Uint8Array<ArrayBuffer> | null> => {
    const { done, value } = await source.read();
    if (done) return null;
    heard((loaded += value.length));
    return value;
  };
  const first = await next();
  if (!first) return;
  if (first[0] !== 0x1f || first[1] !== 0x8b) {
    for (let p: Uint8Array | null = first; p; p = await next()) yield p;
    return;
  }
  const zipped = new ReadableStream<Uint8Array<ArrayBuffer>>({
    start: (c) => c.enqueue(first),
    pull: async (c) => {
      const p = await next();
      if (p) c.enqueue(p);
      else c.close();
    },
  });
  const plain = zipped.pipeThrough(new DecompressionStream('gzip')).getReader();
  for (;;) {
    const { done, value } = await plain.read();
    if (done) return;
    yield value;
  }
}

/** Reads the pack at `res`, handing over every shape and picture as soon as its bytes are here. */
export async function streamPack(res: Response, post: Post): Promise<void> {
  if (!res.ok || !res.body) throw new Error(`${res.url}: ${res.status}`);
  const total = res.headers.get('content-encoding') ? 0 : Number(res.headers.get('content-length') ?? 0);
  let data = new Uint8Array(1 << 20);
  let have = 0;
  let header: PackHeader | null = null;
  let binAt = 0;
  let shape = 0;
  let picture = 0;

  const take = (): void => {
    if (!header) {
      if (have < 12) return;
      const [magic, version, length] = new Uint32Array(data.buffer, 0, 3);
      if (magic !== PACK_MAGIC || version !== PACK_VERSION) throw new Error('not a model pack of this version');
      if (have < 12 + length) return;
      header = JSON.parse(new TextDecoder().decode(data.subarray(12, 12 + length))) as PackHeader;
      binAt = 12 + length;
      post({ kind: 'header', header });
    }
    const bin = data.subarray(binAt, have);
    const here = ([at, length]: readonly [number, number, ...unknown[]]): boolean => at + length <= bin.length;
    for (; picture < header.textures.length && here(header.textures[picture].image); picture++) {
      const [at, length] = header.textures[picture].image;
      const bytes = bin.slice(at, at + length);
      post({ kind: 'picture', at: picture, bytes }, [bytes.buffer]);
    }
    const from = shape;
    const shapes: Shape[] = [];
    for (; shape < header.geometries.length; shape++) {
      const g = header.geometries[shape];
      if (!here(g.index) || !Object.values(g.attributes).every((a) => here(a.view))) break;
      shapes.push(decodeShape(g, bin));
    }
    if (shapes.length) post({ kind: 'shapes', from, shapes }, shapes.flatMap((s) => [s.index.buffer, ...Object.values(s.attributes).map((a) => a.buffer)]));
  };

  await decoderReady;
  for await (const p of pieces(res, (loaded) => post({ kind: 'progress', loaded, total }))) {
    if (have + p.length > data.length) {
      const more = new Uint8Array(Math.max(2 * data.length, have + p.length));
      more.set(data.subarray(0, have));
      data = more;
    }
    data.set(p, have);
    have += p.length;
    take();
  }
  const h = header as PackHeader | null;
  if (!h || shape < h.geometries.length || picture < h.textures.length) throw new Error('the pack is cut short');
  post({ kind: 'done' });
}

// (Imported by a test there is nobody to answer.)
if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof (self as { importScripts?: unknown }).importScripts !== 'undefined') {
  const post = self.postMessage.bind(self) as unknown as (m: FromPackWorker, hand: Transferable[]) => void;
  self.onmessage = ({ data }: MessageEvent<string>) => {
    fetch(data)
      .then((res) => streamPack(res, (m, hand = []) => post(m, hand)))
      .catch((e: unknown) => post({ kind: 'failed', message: String(e) }, []));
  };
}
