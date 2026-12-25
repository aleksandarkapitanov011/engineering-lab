/**
 * Keeping a big model on the device: its finished parts, the air round it (CFD) and the model views of its drawings are downloaded ahead, so it
 * opens without waiting and without a network. They go into the cache the service worker (vite.config.ts) serves them
 * from; the app itself, the theory and the small pictures are cached when the app is installed.
 */
import type { Mechanism } from '../core/types';
import { packUrl } from './partsPack';
import { viewPictures } from './shipped';

/** The same name as MODELS in the service worker. */
export const KEEP_CACHE = 'el-models';

/** Everything of a mechanism that is not cached with the app; empty for the small ones. */
export function bigFiles(mech: Mechanism): string[] {
  const pack = packUrl(mech);
  return pack ? [pack, ...(mech.flow ? [mech.flow.file] : []), ...viewPictures(mech.id)] : [];
}

/** Their size in bytes. */
export const bigSize = (mech: Mechanism): number => __MODEL_SIZES__[mech.id] ?? 0;

async function missing(cache: Cache, mech: Mechanism): Promise<string[]> {
  const files = bigFiles(mech);
  const hits = await Promise.all(files.map((f) => cache.match(f)));
  return files.filter((_, i) => !hits[i]);
}

export async function isKept(mech: Mechanism): Promise<boolean> {
  return (await missing(await caches.open(KEEP_CACHE), mech)).length === 0;
}

/** Whether the model itself is on the device, so that reading it costs no traffic. */
export async function packKept(mech: Mechanism): Promise<boolean> {
  const pack = packUrl(mech);
  return !!pack && 'caches' in globalThis && !!(await (await caches.open(KEEP_CACHE)).match(pack));
}

/** Downloads what is missing; `onProgress` hears the part done, 0…1. Rejects when a file cannot be had. */
export async function keep(mech: Mechanism, onProgress: (part: number) => void): Promise<void> {
  const cache = await caches.open(KEEP_CACHE);
  const total = bigSize(mech);
  let loaded = 0;
  // One after another: the first is most of it, and a phone's connection is not faster with more.
  for (const url of await missing(cache, mech)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    const stored = cache.put(url, res.clone());
    const reader = res.body?.getReader();
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      loaded += value.length;
      if (total) onProgress(Math.min(1, loaded / total));
    }
    await stored;
  }
  // Ask the browser not to clear it when space runs short (it may refuse).
  await navigator.storage?.persist?.().catch(() => false);
}
