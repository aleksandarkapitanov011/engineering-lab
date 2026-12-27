/**
 * Picture of the screw jack for its catalogue card: the whole jack with the screw wound part of the way up. Built
 * only to render the picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import type { MaterialKit } from '../../three/materials';
import { makeParts } from './parts';

/** Lift of the screw and its turn in the picture (mm, rad). */
const SHOW = { lift: 60, turn: -0.5 };

function place(g: THREE.Group, kit: MaterialKit): void {
  for (const def of makeParts()) {
    const o = def.build({ materials: kit });
    if (def.body) {
      // Body parts are built along +Z on the jack axis (world y).
      const w = new THREE.Group();
      w.rotation.x = -Math.PI / 2;
      w.add(o);
      w.position.y = SHOW.lift;
      if (def.id !== 'cap' && def.id !== 'capScrew') o.rotation.z = SHOW.turn;
      g.add(w);
    } else g.add(o);
  }
}

export const screwJackPreview: Preview3D = {
  dir: [0.8, 0.45, 1],
  build(kit) {
    const g = new THREE.Group();
    place(g, kit);
    // The lever makes the jack 0.8 m across; the card shows it at half size.
    g.scale.setScalar(0.5);
    return g;
  },
};
