/**
 * Picture of the shafts folder: a stepped shaft with a gear, two ball bearings and a key, and a second, plain
 * shaft lying beside it. Built only to render the folder's picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import { buildGear } from '../../components3d';
import { ballBearing, extrudeCentered, roundedRect, steppedShaft } from '../../three/geom';

export const shaftsPreview: Preview3D = {
  dir: [0.35, 0.7, 1],
  build(kit) {
    const g = new THREE.Group();
    const segs = [
      { z0: -70, z1: -25, r: 15 },
      { z0: -25, z1: 8.5, r: 17.5 },
      { z0: 8.5, z1: 25, r: 22 },
      { z0: 25, z1: 111.5, r: 20 },
      { z0: 111.5, z1: 133, r: 17.5 },
    ];
    const sh = new THREE.Group();
    sh.add(new THREE.Mesh(steppedShaft(segs, 1, [{ z0: -63, z1: -31, b: 8, t1: 4 }, { z0: 60, z1: 90, b: 12, t1: 5 }]), kit.steel()));
    const gear = buildGear({ m: 3, z: 27, b: 30, boreD: 40 }, kit);
    gear.position.z = 40;
    const mats = { ring: () => kit.steel(), ball: () => kit.steel() };
    const bA = ballBearing(35, 72, 17, 9, 11.1, mats);
    const bB = ballBearing(35, 72, 17, 9, 11.1, mats);
    bB.position.z = 120;
    const key = new THREE.Mesh(extrudeCentered(roundedRect(12, 8, 0.4), 30, { bevel: 0.3, curveSegments: 4 }), kit.darkSteel());
    key.position.set(19, 0, 75);
    key.rotation.z = Math.PI / 2;
    sh.add(gear, bA, bB, key);
    sh.rotation.y = Math.PI / 2;
    sh.position.set(-30, 44, 0);
    const plain = new THREE.Mesh(steppedShaft([{ z0: -80, z1: -40, r: 12 }, { z0: -40, z1: 50, r: 15 }, { z0: 50, z1: 80, r: 12 }], 1), kit.steel());
    plain.rotation.y = Math.PI / 2;
    plain.position.set(-10, 15, 70);
    g.add(sh, plain);
    return g;
  },
};
