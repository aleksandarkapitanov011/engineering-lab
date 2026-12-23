/**
 * Pictures of the V-belt drive. The belt and chain drives folder: the two pulleys with their belts, the bushes and
 * the shaft ends, without the motor and the fan. The catalogue card: the same, seen a little more from the front.
 * Built only to render each picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import { BORE, FAN } from './params';
import { makeParts } from './parts';

function drivePicture(kit: Parameters<Preview3D['build']>[0]): THREE.Group {
  const g = new THREE.Group();
  const parts = makeParts();
  for (const id of ['pulley1', 'bush1', 'keyMotor', 'belts', 'pulley2', 'bush2', 'keyFan']) {
    const def = parts.find((p) => p.id === id);
    if (!def) throw new Error(`vBeltPreview: no part '${id}'`);
    const o = def.build({ materials: kit });
    o.position.set(...def.position);
    const holder = new THREE.Group();
    if (def.body === 'fan' && id !== 'belts') holder.position.set(FAN.x, FAN.y, 0);
    holder.add(o);
    g.add(holder);
  }
  // Short shaft ends behind the pulleys.
  const stub = (x: number, y: number, d: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, 70, 40).rotateX(Math.PI / 2), kit.steel());
    m.position.set(x, y, 45);
    return m;
  };
  g.add(stub(0, 0, BORE.motor), stub(FAN.x, FAN.y, BORE.fan));
  // The pictures are framed by size; the drive is drawn at 3/4 so its span matches the other cards.
  g.scale.setScalar(0.75);
  return g;
}

export const beltChainPreview: Preview3D = { dir: [0.35, 0.3, 1], build: drivePicture };
export const vBeltPreview: Preview3D = { dir: [0.5, 0.35, 1], build: drivePicture };
