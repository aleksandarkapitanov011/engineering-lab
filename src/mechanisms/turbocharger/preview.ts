/** Picture of the turbocharger for the catalogue card: the whole unit, seen from the compressor's side. */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import type { MaterialKit } from '../../three/materials';
import { loadTurbo } from './glb';
import { makeParts } from './parts';

function place(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  for (const p of makeParts()) {
    const o = p.build({ materials: kit });
    o.position.set(...p.position);
    // The parts of the turning body are built along +z of its axis, which points to the back here.
    const w = new THREE.Group().add(o);
    if (p.body) w.rotation.y = Math.PI;
    g.add(w);
  }
  return g;
}

export const turboPreview: Preview3D = { dir: [-0.75, 0.4, 1], load: loadTurbo, build: place };
