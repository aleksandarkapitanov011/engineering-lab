/**
 * Pictures of the relief valve. The springs folder: the spring on its own beside the poppet and the plate, pulled
 * apart along the axis. The catalogue card: the whole valve. Built only to render each picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import type { MaterialKit } from '../../three/materials';
import { makeParts } from './parts';

function place(g: THREE.Group, kit: MaterialKit, ids: string[], lift: Record<string, number> = {}): void {
  const parts = makeParts();
  for (const id of ids) {
    const def = parts.find((p) => p.id === id);
    if (!def) throw new Error(`reliefValvePreview: no part '${id}'`);
    const o = def.build({ materials: kit });
    if (def.body) {
      // Body parts are built along +Z on the valve axis (world y).
      const w = new THREE.Group();
      w.rotation.x = -Math.PI / 2;
      o.position.set(...def.position);
      w.add(o);
      w.position.y = lift[id] ?? 0;
      g.add(w);
    } else {
      o.position.set(...def.position);
      o.position.y += lift[id] ?? 0;
      g.add(o);
    }
  }
}

export const springsPreview: Preview3D = {
  dir: [0.6, 0.35, 1],
  build(kit) {
    const g = new THREE.Group();
    place(g, kit, ['poppet', 'spring', 'plate'], { poppet: -14, plate: 14 });
    return g;
  },
};

export const reliefValvePreview: Preview3D = {
  dir: [0.7, 0.4, 1],
  build(kit) {
    const g = new THREE.Group();
    place(g, kit, ['body', 'poppet', 'spring', 'plate', 'seal', 'bonnet', 'screw', 'nut']);
    return g;
  },
};
