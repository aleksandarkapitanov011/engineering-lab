/** Check that the local studio maps decode at their intended mobile sizes. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { expect, it } from 'vitest';

const folder = join(__dirname, '../src/three/studio');

it('ships a 2:1 HDR panorama and a mipmapped, linear floor texture', () => {
  const hdr = readFileSync(join(folder, 'studio-small-08.hdr'));
  const panorama = new HDRLoader().parse(Uint8Array.from(hdr).buffer);
  expect([panorama.width, panorama.height]).toEqual([1024, 512]);
  const floor = readFileSync(join(folder, 'concrete-roughness.ktx2'));
  expect(floor.subarray(0, 12).toString('hex')).toBe('ab4b5458203230bb0d0a1a0a');
  expect([20, 24, 40].map(offset => floor.readUInt32LE(offset))).toEqual([256, 256, 9]);
  // The KTX2 data format descriptor identifies linear light with transfer function 1.
  expect(floor[floor.readUInt32LE(48) + 14]).toBe(1);
  expect(hdr.length + floor.length).toBeLessThan(1_600_000);
});
