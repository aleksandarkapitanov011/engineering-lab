/**
 * Picture of the shrink-fitted gear for its catalogue card: the pedestal with the shaft and the gear on its end, the
 * gear turned a little so that its web holes show. Built only to render the picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import type { MaterialKit } from '../../three/materials';
import { makeParts } from './parts';

function place(g: THREE.Group, kit: MaterialKit): void {
  for (const def of makeParts()) {
    const o = def.build({ materials: kit });
    if (def.body) {
      // Body parts are built along +Z on the shaft axis (world x).
      const w = new THREE.Group();
      w.rotation.y = Math.PI / 2;
      o.position.set(...def.position);
      w.add(o);
      if (def.id === 'gear') o.rotation.z = 0.3;
      g.add(w);
    } else {
      o.position.set(...def.position);
      g.add(o);
    }
  }
}

export const pressFitPreview: Preview3D = {
  dir: [0.9, 0.45, 1],
  build(kit) {
    const g = new THREE.Group();
    place(g, kit);
    return g;
  },
};
