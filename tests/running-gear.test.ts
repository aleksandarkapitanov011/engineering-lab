/** Exercise the sliding spline, stationary seal and roller clearances on actual triangle surfaces. */
import { expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial } from 'three';
import * as p from '../src/components3d';
import { createGhostKit } from '../src/three/materials';
import { surfaceGap } from './helpers/clearance';

const ghost = new MeshBasicMaterial(), kit = createGhostKit(ghost);
const spline = { rootD: 20, tipD: 24, teeth: 10, toothWidth: 3, length: 42, D: 36, gap: 0.1 };
const bearing: p.RollerSpec = { designation: 'fixture', kind: 'roller', d: 20, D: 40, B: 14, C: 1, C0: 1,
  rollers: { count: 12, diameter: 6, pitchDiameter: 30, length: 11, clearance: 0.1 } };

it('allows axial travel and catches a half-tooth mismatch', () => {
  const shaft = p.buildSplinedShaft(spline, kit), hub = p.buildSplinedHub({ ...spline, length: 16 }, kit);
  for (const z of [-30,-20,0,20,30]) {
    hub.position.z = z;
    expect(surfaceGap(hub, shaft)).toBeGreaterThan(0.08);
  }
  hub.position.z = 0;
  hub.rotation.z = Math.PI / spline.teeth;
  expect(surfaceGap(shaft, hub)).toBe(0);
  expect(() => p.buildSplinedHub({ ...spline, toothWidth: 7 }, kit)).toThrow();
});

it('keeps both roller sets between their tracks throughout a repeating sector', () => {
  const needles = { ...bearing, rollers: { ...bearing.rollers, count: 28, diameter: 2.5 } };
  for (const assembly of [p.buildRollerBearing(bearing, kit), p.buildNeedleBearing(needles, kit)]) {
    const [inner, outer, rollers] = assembly.children;
    for (const angle of [0, 0.01, Math.PI / 128, Math.PI / 64]) {
      rollers.rotation.z = angle;
      for (const race of [inner, outer]) expect(surfaceGap(rollers, race)).toBeGreaterThan(0.03);
    }
    for (const mesh of assembly.children) expect((mesh as Mesh).material).toBe(ghost);
  }
  expect(() => p.buildNeedleBearing(bearing, kit)).toThrow();
  expect(() => p.buildRollerBearing({ ...bearing, rollers: { ...bearing.rollers, count: 20 } }, kit)).toThrow();
}, 20000);

it('seats the lip on the matching journal and rejects an inverted seal', () => {
  const seal = p.buildOilSeal({ d: 20, D: 34, length: 7 }, kit);
  expect(surfaceGap(seal, p.buildPin({ d: 20, length: 26 }, kit))).toBeCloseTo(0);
  expect(seal.material).toBe(ghost);
  expect(() => p.buildOilSeal({ d: 20, D: 19, length: 7 }, kit)).toThrow();
});
