/** Check both drive loops against their wheels, including the last chain joint. */
import { expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial } from 'three';
import * as p from '../src/components3d';
import { createGhostKit } from '../src/three/materials';
import { surfaceGap } from './helpers/clearance';

const ghost = new MeshBasicMaterial(), kit = createGhostKit(ghost);
const left = { d: 10, D: 30, width: 10, flange: 2 };
const sprocket = { teeth: 16, pitch: 10, rollerD: 5.5, width: 5, d: 14 };
const spec = { sprocket, spanLinks: 10, pinD: 3, innerWidth: 6, plateThickness: 1 };

it('runs between both flanges on equal and unequal pulleys', () => {
  for (const D of [20, 30, 50]) {
    const right = { ...left, D };
    const belt = p.buildBelt({ left, right, width: 9, thickness: 1.5, centres: 65 }, kit);
    for (const [i, wheel] of [left, right].entries()) {
      const pulley = p.buildPulley(wheel, kit);
      pulley.position.x = i * 65;
      const gap = surfaceGap(belt, pulley);
      expect(gap).toBeGreaterThan(0.019);
      expect(gap).toBeLessThan(0.05);
    }
    expect(belt.material).toBe(ghost);
  }
  expect(() => p.buildBelt({ left, right: left, width: 11, thickness: 1, centres: 65 }, kit)).toThrow();
});

it('seats every roller at one pitch and detects a half-tooth error', () => {
  const stations = p.chainStations(spec), chain = p.buildChain(spec, kit);
  expect(stations).toHaveLength(36);
  stations.forEach(([x, y], i) => {
    const [u, v] = stations[(i + 1) % stations.length];
    expect(Math.hypot(u - x, v - y)).toBeCloseTo(10, 9);
  });
  for (const m of chain.children) expect((m as Mesh).material).toBe(ghost);
  const wheel = p.buildSprocket(sprocket, kit);
  for (const x of [0, 100]) {
    wheel.position.x = x;
    expect(surfaceGap(chain, wheel)).toBeGreaterThan(0.09);
  }
  wheel.rotation.z = Math.PI / sprocket.teeth;
  expect(surfaceGap(chain, wheel)).toBe(0);
});

it('rejects invalid chain joints and incompatible spans', () => {
  for (const change of [{ pinD: 6 }, { innerWidth: 5 }, { spanLinks: 4 },
    { spanLinks: 8.5 }, { sprocket: { ...sprocket, teeth: 15 } }]) {
    expect(() => p.buildChain({ ...spec, ...change }, kit)).toThrow();
  }
});
