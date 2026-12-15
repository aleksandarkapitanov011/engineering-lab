/** Verify actuator travel, open fluid passages, end stops and the caller’s material kit. */
import { expect, it } from 'vitest';
import { Box3, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import * as p from '../src/components3d';
import { createGhostKit } from '../src/three/materials';
import { surfaceGap } from './helpers/clearance';

const ghost = new MeshBasicMaterial(), kit = createGhostKit(ghost);
const spec = { bore: 32, rodD: 12, stroke: 50, wall: 3, headWidth: 8, pistonWidth: 12,
  portD: 5, clearance: 0.12, endGap: 2 };

for (const build of [p.buildHydraulicCylinder, p.buildPneumaticCylinder]) {
  it(build.name + ' clears the full stroke and leaves both ports open', () => {
    const assembly = build(spec, kit), [fixed, moving] = assembly.children;
    assembly.traverse(o => { if (o instanceof Mesh) expect(o.material).toBe(ghost); });
    expect(moving.position.z).toBe(2);
    for (const z of [2, 14.5, 27, 39.5, 52]) {
      moving.position.z = z;
      const gap = surfaceGap(fixed, moving);
      expect(gap).toBeGreaterThan(0.10);
      expect(gap).toBeLessThan(0.121);
      expect(new Box3().setFromObject(moving).max.z).toBeCloseTo(z + 80);
    }
    const ray = new Raycaster(new Vector3(0, 11.06, -20), new Vector3(0, 0, 1));
    expect(ray.intersectObject(fixed)).toHaveLength(0);
    expect(ray.intersectObject(moving).length).toBeGreaterThan(0);
    for (const z of [-1, 55]) {
      moving.position.z = z;
      expect(surfaceGap(fixed, moving)).toBe(0);
    }
  }, 15000);
}

it('rejects blocked ports, insufficient radial clearance and impossible travel', () => {
  for (const change of [{ rodD: 32 }, { portD: 10 }, { clearance: 0.001 }, { stroke: NaN }, { endGap: 0 }]) {
    expect(() => p.buildHydraulicCylinder({ ...spec, ...change }, kit)).toThrow();
  }
});
