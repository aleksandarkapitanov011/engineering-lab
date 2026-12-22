/** Check surface intersections, shared geometry and running clearance on the actual spur assembly. */
import { expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh } from 'three';
import { MechanismScene } from '../src/three/mechanismScene';
import { spurGear } from '../src/mechanisms/spur-gear';
import { surfaceGap } from './helpers/clearance';

it('measures in mm through parent transforms without changing shared indices', () => {
  const shape = new BoxGeometry(2, 2, 2);
  const indices = shape.index!.array.slice();
  const a = new Mesh(shape), b = new Mesh(shape);
  const root = new Group();
  root.add(a, b);
  root.rotation.z = 0.6;
  root.scale.setScalar(0.15);
  b.position.x = 5;
  expect(surfaceGap(a, b, 0.15)).toBeCloseTo(3);
  b.position.x = 1;
  expect(surfaceGap(a, b, 0.15)).toBe(0);
  expect(shape.index!.array).toEqual(indices);
  expect(shape.boundsTree).toBeUndefined();
});

it('keeps the pinion clear of the opposite shaft through one tooth pitch', () => {
  const scene = new MechanismScene(spurGear);
  try {
    const link = spurGear.kinematics.links[0];
    if (link.kind === 'coupling') throw new Error('Expected a gear mesh');
    for (let i = 0; i <= 4; i++) {
      scene.inputAngle = 2 * Math.PI * i / (4 * link.zFrom);
      scene.update(0);
      expect(surfaceGap(scene.parts.get('pinion')!.content, scene.parts.get('shaft2')!.content)).toBeGreaterThan(0);
    }
  } finally {
    scene.dispose();
  }
});
