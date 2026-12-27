/**
 * Picture of the bearings folder: a deep groove ball bearing standing on edge, a cylindrical roller bearing lying
 * beside it with its inner ring pulled half out (it comes apart), and a short shaft. Built only to render the
 * folder's picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import { ballBearing, merge, revolve, ringProfile, steppedShaft } from '../../three/geom';

export const bearingsPreview: Preview3D = {
  dir: [0.35, 0.75, 1],
  build(kit) {
    const g = new THREE.Group();
    const ball = ballBearing(40, 80, 18, 9, 12.7, { ring: () => kit.bearingSteel(), ball: () => kit.chrome() });
    ball.position.set(-55, 40, 10);
    // The roller bearing: outer ring with its lips and rollers, the plain inner ring slid half out along the axis.
    const roller = new THREE.Group();
    const outer: [number, number][] = [[32.5, -9], [39.4, -9], [40, -8.4], [40, 8.4], [39.4, 9], [32.5, 9], [32, 8.5], [32, 6.2], [36, 6.2], [36, -6.2], [32, -6.2], [32, -8.5], [32.5, -9]];
    roller.add(new THREE.Mesh(revolve(outer, 96), kit.bearingSteel()));
    const one: [number, number][] = [[0, -6], [4.9, -6], [5.5, -5.4], [5.5, 5.4], [4.9, 6], [0, 6]];
    roller.add(new THREE.Mesh(merge(Array.from({ length: 14 }, (_, i) => {
      const a = (2 * Math.PI * i) / 14;
      return revolve(one, 20).translate(30.5 * Math.cos(a), 30.5 * Math.sin(a), 0);
    })), kit.chrome()));
    const inner = new THREE.Mesh(revolve(ringProfile(20, 24.95, -9, 9, 0.6), 96), kit.bearingSteel());
    inner.position.z = 14;
    roller.add(inner);
    roller.rotation.x = -Math.PI / 2;
    roller.position.set(50, 9, 20);
    const shaft = new THREE.Mesh(steppedShaft([{ z0: -70, z1: -20, r: 17.5 }, { z0: -20, z1: 20, r: 20 }, { z0: 20, z1: 70, r: 17.5 }], 1), kit.steel());
    shaft.rotation.y = Math.PI / 2;
    shaft.position.set(10, 17.5, -75);
    g.add(ball, roller, shaft);
    return g;
  },
};
