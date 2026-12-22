/**
 * Picture of the couplings folder: the two hubs of the jaw coupling and its spider pulled apart along the axis, so
 * the jaws and the legs between them can be seen. Built only to render the folder's picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import { makeParts } from './parts';

export const couplingsPreview: Preview3D = {
  dir: [0.55, 0.45, 1],
  build(kit) {
    const g = new THREE.Group();
    const parts = makeParts();
    const place = (id: string, z: number): void => {
      const def = parts.find((p) => p.id === id);
      if (!def) throw new Error(`couplingsPreview: no part '${id}'`);
      const o = def.build({ materials: kit });
      o.position.z = z;
      g.add(o);
    };
    place('hubA', -75);
    place('spider', 0);
    place('hubB', 75);
    g.rotation.y = Math.PI / 2;
    return g;
  },
};
