/**
 * Picture of the plain bearing for its catalogue card: the plummer block on its foot with the cap bolted down, the
 * shaft through it and the oil ring inside. Built only to render the picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import { makeParts } from './parts';
import { RING_DROP } from './params';

export const plainBearingPreview: Preview3D = {
  dir: [0.85, 0.55, 0.8],
  build(kit) {
    const g = new THREE.Group();
    for (const def of makeParts()) {
      const o = def.build({ materials: kit });
      o.position.set(...def.position);
      if (def.body) {
        // Body parts are built along +Z on their own axis (world x); the ring hangs below the shaft's axis.
        const w = new THREE.Group();
        w.rotation.y = Math.PI / 2;
        if (def.body === 'ring') w.position.y = -RING_DROP;
        // The 400 mm shaft is drawn 280 long in the picture: the block, not the bar, should fill the card.
        if (def.body === 'shaft') o.scale.z = 0.7;
        w.add(o);
        g.add(w);
      } else g.add(o);
    }
    return g;
  },
};
