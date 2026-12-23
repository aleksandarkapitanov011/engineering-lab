/**
 * Picture of the roller chain drive for its catalogue card: the two sprockets with the chain, the keys, the end
 * washers and short shaft ends, without the gearmotor and the drum. Built only to render the picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import { BORE, CHAIN_Z, DRUM } from './params';
import { makeParts } from './parts';

function drivePicture(kit: Parameters<Preview3D['build']>[0]): THREE.Group {
  const g = new THREE.Group();
  const parts = makeParts();
  for (const id of ['sprocket1', 'key1', 'washer1', 'chain', 'sprocket2', 'key2', 'washer2']) {
    const def = parts.find((p) => p.id === id);
    if (!def) throw new Error(`chainPreview: no part '${id}'`);
    const o = def.build({ materials: kit });
    o.position.set(...def.position);
    const holder = new THREE.Group();
    if (def.body === 'drum') holder.position.set(DRUM.x, DRUM.y, 0);
    holder.add(o);
    g.add(holder);
  }
  const stub = (x: number, y: number, d: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, 80, 40).rotateX(Math.PI / 2), kit.steel());
    m.position.set(x, y, CHAIN_Z - 60);
    return m;
  };
  g.add(stub(0, 0, BORE.out), stub(DRUM.x, DRUM.y, BORE.drum));
  // The pictures are framed by size; the drive is drawn at half size so its span matches the other cards.
  g.scale.setScalar(0.5);
  return g;
}

export const chainPreview: Preview3D = { dir: [0.5, 0.35, 1], build: drivePicture };
