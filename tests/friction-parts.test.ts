/** Check actual friction surfaces from release through contact and measure axial limits independently. */
import { expect, it } from 'vitest';
import { Box3, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import * as p from '../src/components3d';
import { createGhostKit } from '../src/three/materials';
import { surfaceGap } from './helpers/clearance';

const ghost = new MeshBasicMaterial(), kit = createGhostKit(ghost);
const common = { d: 24, trackD: 60, D: 100, thickness: 6, lining: 3, gap: 0.6 };
const brake = { ...common, backing: 2, holes: 6, holeD: 5 };
const clutch = { ...common, sectors: 8, plateWidth: 9 };

function checkFaces(left: Object3D, right: Object3D, gap: number) {
  const end = new Box3().setFromObject(left).max.z;
  const start = new Box3().setFromObject(right).min.z;
  expect(start - end).toBeCloseTo(gap, 5);
  expect(surfaceGap(left, right)).toBeCloseTo(gap, 5);
}

it('takes up both clutch gaps against a stationary flywheel', () => {
  const [flywheel, disc, pressure] = p.buildDryClutch(clutch, kit).children;
  expect(disc.position.z).toBeCloseTo(0.6);
  expect(pressure.position.z).toBeCloseTo(11.7);
  for (const gap of [0.6, 0.3, 0.05, 0]) {
    disc.rotation.z += 0.13;
    disc.position.z = gap;
    pressure.position.z = 10.5 + 2 * gap;
    checkFaces(flywheel, disc, gap);
    checkFaces(disc, pressure, gap);
  }
  disc.position.z = -0.5;
  expect(new Box3().setFromObject(disc).min.z).toBeLessThan(-6);
  expect(surfaceGap(flywheel, disc)).toBe(0);
}, 15000);

it('clamps a rotating rotor from opposite sides while both pistons clear the caliper', () => {
  const [rotor, caliper, front, rear] = p.buildDiscBrake(brake, kit).children;
  expect(front.position.z).toBeCloseTo(3.6);
  expect(rear.position.z).toBeCloseTo(-3.6);
  for (const gap of [0.6, 0.3, 0.05, 0]) {
    rotor.rotation.z += 0.23;
    front.position.z = 3 + gap;
    rear.position.z = -front.position.z;
    checkFaces(rear, rotor, gap);
    checkFaces(rotor, front, gap);
    expect(surfaceGap(rotor, caliper)).toBeGreaterThan(1.99);
    for (const pad of [front, rear]) expect(surfaceGap(pad, caliper)).toBeGreaterThan(0.19);
  }
  front.position.x = 0.4;
  expect(surfaceGap(front, caliper)).toBe(0);
}, 15000);

it('honours ghost materials and rejects broken tracks and mounting patterns', () => {
  for (const part of [p.buildDryClutch(clutch, kit), p.buildDiscBrake(brake, kit)]) {
    part.traverse(m => { if (m instanceof Mesh) expect(m.material).toBe(ghost); });
  }
  for (const change of [{ holes: 30 }, { holeD: 19 }, { trackD: 100 }, { gap: -1 }, { backing: 0 }]) {
    expect(() => p.buildDiscBrake({ ...brake, ...change }, kit)).toThrow();
  }
  expect(() => p.buildDryClutch({ ...clutch, sectors: 2 }, kit)).toThrow();
});
