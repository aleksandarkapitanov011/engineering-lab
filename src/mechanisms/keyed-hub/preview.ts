/**
 * Picture of the keys and splines folder: a short shaft with a parallel key in its keyway, a loose key and a
 * Woodruff key, a splined shaft with its hub. Built only to render the folder's picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import { buildSplinedHub, buildSplinedShaft } from '../../components3d';
import { extrudeCentered, roundedRect, steppedShaft } from '../../three/geom';

export const keysPreview: Preview3D = {
  dir: [0.35, 0.75, 1],
  build(kit) {
    const g = new THREE.Group();
    // Shaft ø30 lying along X with a keyway on top and its key in it.
    const shaft = new THREE.Mesh(steppedShaft([{ z0: -45, z1: 45, r: 15 }], 1, { z0: -20, z1: 25, b: 8, t1: 4 }), kit.steel());
    const sh = new THREE.Group();
    sh.add(shaft);
    const key = new THREE.Mesh(extrudeCentered(roundedRect(7, 8, 0.4), 45, { bevel: 0.3, curveSegments: 4 }), kit.darkSteel());
    key.position.set(14.5, 0, 2.5);
    sh.add(key);
    sh.rotation.set(0, Math.PI / 2, Math.PI / 2);
    sh.position.set(-18, 15, -18);
    // A loose key and a Woodruff key on the table.
    const loose = new THREE.Mesh(extrudeCentered(roundedRect(40, 10, 4.5), 8, { bevel: 0.4, curveSegments: 12 }), kit.darkSteel());
    loose.rotation.x = -Math.PI / 2;
    loose.position.set(-44, 4, 40);
    const half = new THREE.Shape();
    half.absarc(0, 0, 14, Math.PI, 2 * Math.PI, false);
    half.lineTo(-14, 0);
    const woodruff = new THREE.Mesh(extrudeCentered(half, 5, { bevel: 0.3, curveSegments: 24 }), kit.darkSteel());
    woodruff.position.set(14, 14, 44);
    // Splined shaft with its hub slid half on.
    const spec = { teeth: 6, rootD: 26, tipD: 30, toothWidth: 6, length: 70 };
    const sp = buildSplinedShaft(spec, kit);
    sp.rotation.y = Math.PI / 2;
    sp.position.set(30, 15, -6);
    const hub = buildSplinedHub({ ...spec, length: 24, D: 48, gap: 0.3 }, kit);
    hub.rotation.y = Math.PI / 2;
    hub.position.set(44, 24, -6);
    g.add(sh, loose, woodruff, sp, hub);
    return g;
  },
};
