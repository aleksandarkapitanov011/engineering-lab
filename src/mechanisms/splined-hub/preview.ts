/**
 * Picture of the splined joint for its catalogue card: the wall with the splined shaft, the sliding gear in mesh with
 * the output gear, and the fork on its rail. Built only to render the picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import type { MaterialKit } from '../../three/materials';
import { makeParts } from './parts';
import { A } from './params';

function place(g: THREE.Group, kit: MaterialKit): void {
  for (const def of makeParts()) {
    const o = def.build({ materials: kit });
    if (def.body) {
      // Body parts are built along +Z on their own axis (world x); the output shaft lies a centre distance away.
      const w = new THREE.Group();
      w.rotation.y = Math.PI / 2;
      if (def.body === 'out') w.position.z = -A;
      o.position.set(...def.position);
      w.add(o);
      g.add(w);
    } else {
      o.position.set(...def.position);
      g.add(o);
    }
  }
}

export const splinedHubPreview: Preview3D = {
  dir: [0.9, 0.5, 0.75],
  build(kit) {
    const g = new THREE.Group();
    place(g, kit);
    return g;
  },
};
