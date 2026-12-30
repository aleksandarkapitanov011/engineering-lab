/** Picture of the engine for its catalogue card and the cover of its notebook: every part where it stands. */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import type { MaterialKit } from '../../three/materials';
import { BODIES } from './build';
import { loadEngine } from './glb';
import { makeParts } from './parts';

function whole(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  for (const def of makeParts()) {
    const part = def.build({ materials: kit });
    const b = BODIES.find((x) => x.id === def.body);
    if (!b) {
      g.add(part);
      continue;
    }
    const axle = new THREE.Group();
    axle.position.set(...b.origin);
    axle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...b.axis));
    g.add(axle.add(part));
  }
  return g;
}
export const enginePreview: Preview3D = { dir: [0.9, 0.42, 1], load: loadEngine, build: whole };
