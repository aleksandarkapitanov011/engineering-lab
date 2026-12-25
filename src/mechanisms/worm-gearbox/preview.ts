/**
 * Picture of the worm gearbox for its catalogue card: the worm in its tapered bearings and the wheel – bronze rim,
 * hub and output shaft – in mesh, without the housing, the motor and the fan. Built only to render the picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import { A } from './params';
import { makeParts } from './parts';

function pairPicture(kit: Parameters<Preview3D['build']>[0]): THREE.Group {
  const g = new THREE.Group();
  const parts = makeParts();
  // The body frames of the model: the worm turns about x through the origin, the wheel about z through (0, a, 0).
  const worm = new THREE.Group();
  worm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));
  const wheel = new THREE.Group();
  wheel.position.set(0, A, 0);
  g.add(worm, wheel);
  for (const id of ['worm', 'wormBrgIn', 'wormBrgOut', 'wheelShaft', 'wheelBrgB', 'hubKey', 'hub', 'rim', 'wheelBrgA']) {
    const def = parts.find((p) => p.id === id);
    if (!def) throw new Error(`wormPreview: no part '${id}'`);
    const o = def.build({ materials: kit });
    o.position.set(...def.position);
    (def.body === 'worm' ? worm : wheel).add(o);
  }
  // The pictures are framed by size; the pair is drawn at half size so its span matches the other cards.
  g.scale.setScalar(0.5);
  return g;
}

export const wormPreview: Preview3D = { dir: [0.6, 0.35, 1], build: pairPicture };
