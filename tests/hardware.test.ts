/** Check shaft hardware in its assembled frame and verify the actual machined openings. */
import { Box3, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import * as p from '../src/components3d';
import { createGhostKit, createMaterialKit } from '../src/three/materials';
import { surfaceGap } from './helpers/clearance';

const kit = createMaterialKit();
const screw = { thread: 'M6', head: 'socket', pitch: 1, d: 6, length: 30 } as const;
const bush = { d: 10.1, D: 14, length: 16, flange: { D: 18, thickness: 2 } };
const coupling = { d: 20.2, D: 36, length: 42, keyWidth: 6.2, keyDepth: 3 };
const clip = { d: 12, D: 18, length: 1.5, gapRad: 0.4, holeD: 1.2 };

it('recesses the M6 socket to 3 mm and leaves a solid rim and a clear shank', () => {
  const bolt = p.buildBolt(screw, kit);
  const hit = (x: number) => new Raycaster(new Vector3(x, 0, 10), new Vector3(0, 0, -1)).intersectObject(bolt)[0];
  expect(hit(0).point.z).toBeCloseTo(3);
  expect(hit(4).point.z).toBeCloseTo(6);
  expect(new Box3().setFromObject(bolt).min.z).toBeCloseTo(-30);
  const washer = p.buildWasher({ d: 6.6, D: 12, length: 1.6 }, kit);
  const nut = p.buildNut({ d: 6.2, s: 10, height: 5 }, kit);
  for (const z of [-32, -20, -8]) {
    washer.position.z = z;
    nut.position.z = z - 4;
    for (const pair of [[bolt, washer], [bolt, nut], [washer, nut]]) {
      expect(surfaceGap(pair[0], pair[1])).toBeGreaterThan(0.08);
    }
  }
  washer.position.z = -0.8;
  expect(surfaceGap(bolt, washer)).toBeCloseTo(0);
});

it('leaves running clearance at the pin and only accepts a key aligned with the coupling', () => {
  const pin = p.buildPin({ d: 10, length: 24 }, kit);
  expect(surfaceGap(pin, p.buildBushing(bush, kit))).toBeCloseTo(0.05, 3);
  const sleeve = p.buildCoupling(coupling, kit);
  const key = p.buildKey({ width: 6, height: 6, length: 16 }, kit);
  key.position.x = 9.8;
  expect(surfaceGap(sleeve, key)).toBeGreaterThan(0.08);
  key.position.y = 1;
  expect(surfaceGap(sleeve, key)).toBe(0);
});

it('keeps ghost materials and finite, bounded geometry across the hardware family', () => {
  const ghost = new MeshBasicMaterial(), k = createGhostKit(ghost);
  for (const mesh of [
    p.buildWasher(bush, k), p.buildBushing(bush, k), p.buildBolt(screw, k), p.buildPin(bush, k),
    p.buildNut({ d: 6.2, s: 10, height: 5 }, k), p.buildRetainingRing(clip, k),
    p.buildStud({ d: 8, length: 50, shankD: 7, endLengths: [14, 18] }, k),
    p.buildORing({ d: 20, section: 3 }, k), p.buildCoupling(coupling, k),
    p.buildKey({ length: 24, height: 6, width: 6 }, k),
  ]) {
    expect(mesh.material).toBe(ghost);
    const g = mesh.geometry;
    expect(Array.from(g.getAttribute('position').array).every(Number.isFinite)).toBe(true);
    expect((g.index?.count ?? g.getAttribute('position').count) / 3).toBeLessThan(4000);
  }
});

it('rejects invalid walls, socket depth, plier holes and stud shoulders', () => {
  expect(() => p.buildBushing({ ...bush, D: 10 }, kit)).toThrow();
  expect(() => p.buildBolt({ ...screw, headDims: { k: 3, dk: 10, socketS: 5, socketT: 3, source: 'test' } }, kit)).toThrow();
  expect(() => p.buildRetainingRing({ ...clip, holeD: 3 }, kit)).toThrow();
  expect(() => p.buildStud({ d: 8, length: 20, shankD: 7, endLengths: [12, 12] }, kit)).toThrow();
  expect(() => p.buildCoupling({ ...coupling, keyDepth: 8 }, kit)).toThrow();
});
