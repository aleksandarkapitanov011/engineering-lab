/** Pictures of the supercharger: the car parts folder shows the two rotors with their gears, the catalogue card the whole unit. Built only to render each picture once. */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import type { MaterialKit } from '../../three/materials';
import { kinematics } from './model';
import { makeParts } from './parts';

function place(kit: MaterialKit, ids?: string[]): THREE.Group {
  const g = new THREE.Group();
  for (const p of makeParts()) {
    if (ids && !ids.includes(p.id)) continue;
    const o = p.build({ materials: kit });
    o.position.set(...p.position);
    const body = kinematics.bodies.find((b) => b.id === p.body);
    if (!body) g.add(o);
    else {
      // The parts of a turning body are built along +z of its axis, which points to the back here.
      const w = new THREE.Group().add(o);
      w.rotation.y = Math.PI;
      w.position.set(...body.origin);
      g.add(w);
    }
  }
  return g;
}

export const carPartsPreview: Preview3D = {
  dir: [0.75, 0.5, 1],
  build: (kit) => place(kit, ['rotorDrive', 'rotorDriven', 'gearDrive', 'gearDriven', 'bearingFrontDrive', 'bearingFrontDriven', 'bearingRearDrive', 'bearingRearDriven']),
};

export const rootsBlowerPreview: Preview3D = { dir: [0.75, 0.4, 1], build: (kit) => place(kit) };
