/** Keeping a big model on the device (src/three/keep.ts). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import '../src/mechanisms';
import { catalogue, getMechanism } from '../src/core/registry';
import { KEEP_CACHE, bigFiles, bigSize, isKept, keep, packKept } from '../src/three/keep';

const bike = getMechanism('superbike')!;
const onDisk = (url: string): string => `public/${url.replace(/^(\.?\/)/, '').replace(/\?.*/, '')}`;

/** Cache Storage in memory, and a server that has everything except `gone`. */
function device(gone = ''): Map<string, Response> {
  const kept = new Map<string, Response>();
  vi.stubGlobal('caches', {
    open: async (name: string) => {
      expect(name).toBe(KEEP_CACHE);
      return { match: async (u: string) => kept.get(u), put: async (u: string, r: Response) => void kept.set(u, r) };
    },
  });
  vi.stubGlobal('fetch', vi.fn(async (u: string) => (gone && u.includes(gone) ? new Response(null, { status: 404 }) : new Response(readFileSync(onDisk(u))))));
  return kept;
}
afterEach(() => vi.unstubAllGlobals());

describe('keeping a model on the device', () => {
  it('knows the files and their size; small models need none', () => {
    const files = bigFiles(bike);
    expect(files.length).toBeGreaterThan(5);
    expect(files.filter((f) => !existsSync(onDisk(f)))).toEqual([]);
    expect(bigSize(bike)).toBe(files.reduce((n, f) => n + statSync(onDisk(f)).size, 0));
    for (const m of catalogue()) if (m.kind === 'mechanism' && !m.preload) expect(bigFiles(m)).toEqual([]);
  });

  it('downloads what is missing, says how far it is, and only once', async () => {
    const kept = device();
    expect(await isKept(bike)).toBe(false);
    const parts: number[] = [];
    await keep(bike, (p) => parts.push(p));
    expect([...kept.keys()]).toEqual(bigFiles(bike));
    expect(parts.at(-1)).toBe(1);
    expect(parts).toEqual([...parts].sort((a, b) => a - b));
    expect(await isKept(bike)).toBe(true);
    await keep(bike, () => undefined);
    expect(fetch).toHaveBeenCalledTimes(bigFiles(bike).length);
  });

  it('fails when a file cannot be had, and does not count as kept', async () => {
    device('view-');
    await expect(keep(bike, () => undefined)).rejects.toThrow('404');
    expect(await isKept(bike)).toBe(false);
  });

  it('tells whether the model itself is there, so that it can be read ahead without traffic', async () => {
    const kept = device();
    expect(await packKept(bike)).toBe(false);
    kept.set(bigFiles(bike)[0], new Response('x'));
    expect(await packKept(bike)).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
    expect(await packKept(getMechanism('spur-gear')!)).toBe(false);
  });

  it('uses the cache the service worker serves from', () => {
    expect(readFileSync('vite.config.ts', 'utf8')).toContain(`const MODELS = '${KEEP_CACHE}';`);
  });
});
