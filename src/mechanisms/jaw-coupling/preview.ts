/**
 * Pictures of the jaw coupling. The couplings folder: the two hubs and the spider pulled apart along the axis, so the
 * jaws and the legs between them can be seen. The catalogue card: the coupling assembled on the two shaft ends,
 * without the motor and the pump (the whole drive is too long for a card). Built only to render each picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import { BORE, X } from './params';
import { makeParts } from './parts';

export const couplingsPreview: Preview3D = {
  dir: [0.55, 0.45, 1],
  build(kit) {
    const g = new THREE.Group();
    const parts = makeParts();
    const place = (id: string, z: number): void => {
      const def = parts.find((p) => p.id === id);
      if (!def) throw new Error(`couplingsPreview: no part '${id}'`);
      const o = def.build({ materials: kit });
      o.position.z = z;
      g.add(o);
    };
    place('hubA', -75);
    place('spider', 0);
    place('hubB', 75);
    g.rotation.y = Math.PI / 2;
    return g;
  },
};

/** The card picture: the hubs, the spider and the keys where the parts list puts them, on short shaft ends. */
export const jawCouplingPreview: Preview3D = {
  dir: [0.55, 0.4, 1],
  build(kit) {
    const g = new THREE.Group();
    const parts = makeParts();
    for (const id of ['keyA', 'hubA', 'spider', 'hubB', 'keyB']) {
      const def = parts.find((p) => p.id === id);
      if (!def) throw new Error(`jawCouplingPreview: no part '${id}'`);
      const o = def.build({ materials: kit });
      if (def.position) o.position.set(...def.position);
      g.add(o);
    }
    // The shaft ends stick 40 mm out of the hubs (body z = world x).
    const stub = (d: number, z0: number, z1: number): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, z1 - z0, 48).rotateX(Math.PI / 2), kit.steel());
      m.position.z = (z0 + z1) / 2;
      return m;
    };
    g.add(stub(BORE.motor, X.hubA0 - 40, X.motorShaftEnd), stub(BORE.pump, X.pumpShaftEnd, X.hubB1 + 40));
    g.rotation.y = Math.PI / 2;
    return g;
  },
};
